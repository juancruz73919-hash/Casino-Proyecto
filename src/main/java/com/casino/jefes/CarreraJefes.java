package com.casino.jefes;

import com.casino.aleatorio.GeneradorAleatorio;
import com.casino.guardado.Datos;
import com.casino.guardado.Guardable;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.EnumSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.LongConsumer;
import java.util.function.LongSupplier;

/**
 * La carrera de jefes: cinco peleas seguidas con dados, cada una más difícil.
 *
 * Un turno: lanzas cinco dados, guardas los que quieras y relanzas hasta dos veces. Con lo que tengas
 * atacas (el jefe pierde esa vida y luego te golpea) o te cubres (paras hasta esa cantidad de su golpe).
 * El golpe del jefe se anuncia antes de que decidas.
 *
 * Se entra pagando. Al vencer a un jefe puedes cobrar el botín e irte, o elegir una ventaja y seguir.
 * Si te derrotan pierdes el botín. Las cartas de jefe y la experiencia se quedan siempre.
 * Los premios son fijos: no llevan multiplicador de nivel, racha ni fiebre.
 */
public class CarreraJefes implements Guardable {
    public static final long ENTRADA_MINIMA = 500;
    static final int VIDA = 100;
    static final int RELANZAMIENTOS = 2;
    static final int CURA_ENTRE_JEFES = 35;
    static final int CURA_KAPPA = 10;
    static final int CANSANCIO = 8;                 // desde este turno el jefe pega cada vez más: nadie aguanta sin atacar
    static final long XP_POR_JEFE = 30;

    /** Lo que la carrera necesita del resto del casino. */
    public interface Premios {
        /** Da la carta del jefe si no la tenías. Devuelve true si es nueva. */
        boolean carta(String id);

        void cofre();

        /** Una tirada gratis del gacha: devuelve la carta para enseñarla. */
        Map<String, Object> tirada();

        void experiencia(long puntos);

        boolean tieneCarta(String id);
    }

    private final LongConsumer cobrar;
    private final LongConsumer abonar;
    private final LongSupplier entradaMaxima;
    private final Premios premios;
    private final GeneradorAleatorio azar;

    private boolean activa;
    private boolean descanso;                        // true = jefe vencido, falta decidir si sigues
    private long entrada;
    private int indice;
    private int vida;
    private int vidaMaxima;
    private int vidaJefe;
    private int turno;
    private int golpe;                               // lo que hará el jefe al acabar tu turno
    private int congelado;                           // dado que no se puede relanzar, o -1
    private int relanzamientos;
    private int[] dados = {};                        // vacío = aún no has lanzado en este turno
    private boolean fenixUsado;
    private final Set<Ventaja> ventajas = EnumSet.noneOf(Ventaja.class);
    private List<Ventaja> ofertas = List.of();
    private int mejor;                               // jefes vencidos en tu mejor carrera
    private int completadas;

    public CarreraJefes(LongConsumer cobrar, LongConsumer abonar, LongSupplier entradaMaxima, Premios premios, GeneradorAleatorio azar) {
        this.cobrar = cobrar;
        this.abonar = abonar;
        this.entradaMaxima = entradaMaxima;
        this.premios = premios;
        this.azar = azar;
    }

    /* ---------- acciones ---------- */
    public synchronized Map<String, Object> empezar(long monto) {
        if (activa) throw new IllegalStateException("Ya tienes una carrera en marcha.");
        if (monto < ENTRADA_MINIMA || monto > entradaMaxima.getAsLong()) {
            throw new IllegalArgumentException("La entrada va de " + ENTRADA_MINIMA + " a " + entradaMaxima.getAsLong() + " chelines.");
        }
        try {
            cobrar.accept(monto);
        } catch (IllegalStateException e) {
            throw new IllegalStateException("No te alcanza el saldo para esa entrada.");
        }
        activa = true;
        entrada = monto;
        indice = 0;
        vidaMaxima = vida = VIDA;
        ventajas.clear();
        fenixUsado = false;
        prepararJefe();
        return respuesta(List.of());
    }

    /** guardados: posiciones (0 a 4) que no se relanzan. En el primer lanzamiento del turno no se usa. */
    public synchronized Map<String, Object> lanzar(List<Integer> guardados) {
        enPelea();
        if (dados.length == 0) {
            dados = new int[5];
            for (int i = 0; i < 5; i++) dados[i] = 1 + azar.siguienteEntero(6);
            return respuesta(List.of(mapa("tipo", "lanzar", "cuales", List.of(0, 1, 2, 3, 4))));
        }
        if (relanzamientos <= 0) throw new IllegalStateException("Ya no te quedan relanzamientos.");
        List<Integer> cuales = new ArrayList<>();
        for (int i = 0; i < 5; i++) if (!guardados.contains(i) && i != congelado) cuales.add(i);
        if (cuales.isEmpty()) throw new IllegalArgumentException("Suelta al menos un dado para relanzar.");
        for (int i : cuales) dados[i] = 1 + azar.siguienteEntero(6);
        relanzamientos--;
        return respuesta(List.of(mapa("tipo", "lanzar", "cuales", cuales)));
    }

    public synchronized Map<String, Object> atacar() {
        enPelea();
        conDados();
        List<Map<String, Object>> sucesos = new ArrayList<>();
        Combinacion c = Combinacion.de(dados);
        boolean critico = tengo(Ventaja.CRITICO) && azar.siguienteEntero(5) == 0;
        int fuerza = puntos(c) * (critico ? 2 : 1);
        boolean antes = enfurecido();
        vidaJefe = Math.max(0, vidaJefe - fuerza);
        sucesos.add(mapa("tipo", "golpe", "monto", fuerza, "critico", critico, "combinacion", c.nombre(), "vidaJefe", vidaJefe));
        if (tengo(Ventaja.SANGRE)) curarme(fuerza * 15 / 100, sucesos);
        if (vidaJefe == 0) return vencer(sucesos);
        if (!antes && enfurecido()) sucesos.add(mapa("tipo", "furia"));
        return turnoDelJefe(0, c.ordinal() >= Combinacion.TRIO.ordinal(), sucesos);
    }

    public synchronized Map<String, Object> cubrirse() {
        enPelea();
        conDados();
        int escudo = puntos(Combinacion.de(dados));
        List<Map<String, Object>> sucesos = new ArrayList<>();
        sucesos.add(mapa("tipo", "escudo", "monto", escudo));
        return turnoDelJefe(escudo, false, sucesos);
    }

    /** Tras vencer a un jefe: elige una ventaja y pasa al siguiente. */
    public synchronized Map<String, Object> seguir(String id) {
        enDescanso();
        Ventaja v = Ventaja.de(id);
        if (v == null || !ofertas.contains(v)) throw new IllegalArgumentException("Elige una de las tres ventajas.");
        ventajas.add(v);
        if (v == Ventaja.CORAZON) {
            vidaMaxima += 30;
            vida += 30;
        }
        indice++;
        prepararJefe();
        return respuesta(List.of());
    }

    /** Cobra el botín y termina. Solo entre jefe y jefe. */
    public synchronized Map<String, Object> cobrarBotin() {
        enDescanso();
        return terminar(true, new ArrayList<>());
    }

    /** Dejar la pelea a medias: cuenta como derrota. */
    public synchronized Map<String, Object> rendirse() {
        enPelea();
        return terminar(false, new ArrayList<>());
    }

    /* ---------- la pelea ---------- */
    private Jefe jefe() { return Jefe.values()[indice]; }

    private boolean tengo(Ventaja v) { return ventajas.contains(v); }

    private boolean enfurecido() {
        return jefe() == Jefe.ONI && vidaJefe * 3 <= jefe().vida || jefe() == Jefe.DRAGON && vidaJefe * 2 <= jefe().vida;
    }

    private boolean dormido() { return jefe() == Jefe.TANUKI && turno % 3 == 0; }

    private boolean hayViento() { return jefe() == Jefe.TENGU && turno % 2 == 1; }

    private void prepararJefe() {
        descanso = false;
        ofertas = List.of();
        vidaJefe = jefe().vida;
        turno = 0;
        nuevoTurno();
    }

    private void nuevoTurno() {
        turno++;
        dados = new int[0];
        relanzamientos = RELANZAMIENTOS + (tengo(Ventaja.MUNECA) ? 1 : 0) - (hayViento() ? 1 : 0);
        congelado = jefe() == Jefe.DRAGON ? azar.siguienteEntero(5) : -1;
        golpe = jefe().golpeMinimo + azar.siguienteEntero(jefe().golpeMaximo - jefe().golpeMinimo + 1) + 3 * Math.max(0, turno - CANSANCIO);
        if (dormido()) golpe = 0;
        else if (enfurecido()) golpe = jefe() == Jefe.ONI ? golpe * 2 : golpe * 3 / 2;
    }

    /** Lo que vale una combinación con tus ventajas y el truco del jefe. */
    private int puntos(Combinacion c) {
        int p = c.base() + Arrays.stream(dados).sum();
        if (tengo(Ventaja.SEISES)) p += 6 * (int) Arrays.stream(dados).filter(d -> d == 6).count();
        if (tengo(Ventaja.FUERZA)) p += 10;
        if (tengo(Ventaja.ESCALERA) && c.esEscalera()) p += 25;
        if (tengo(Ventaja.PARES) && c.esDePares()) p += 14;
        return jefe() == Jefe.DRAGON && enfurecido() && c.esDePares() ? p / 2 : p;
    }

    private void curarme(int cuanto, List<Map<String, Object>> sucesos) {
        int antes = vida;
        vida = Math.min(vidaMaxima, vida + cuanto);
        if (vida > antes) sucesos.add(mapa("tipo", "cura", "monto", vida - antes, "vida", vida));
    }

    private Map<String, Object> turnoDelJefe(int escudo, boolean golpeFuerte, List<Map<String, Object>> sucesos) {
        if (jefe() == Jefe.KAPPA) {
            int antes = vidaJefe;
            if (!golpeFuerte) vidaJefe = Math.min(jefe().vida, vidaJefe + CURA_KAPPA);
            if (vidaJefe > antes) sucesos.add(mapa("tipo", "curaJefe", "monto", vidaJefe - antes, "vidaJefe", vidaJefe));
        }
        if (golpe == 0) {
            sucesos.add(mapa("tipo", "duerme"));
        } else {
            int recibido = Math.max(0, golpe - escudo - (tengo(Ventaja.ESCAMAS) ? 5 : 0));
            vida = Math.max(0, vida - recibido);
            sucesos.add(mapa("tipo", "ataque", "monto", recibido, "parado", golpe - recibido, "vida", vida));
            if (vida == 0 && tengo(Ventaja.FENIX) && !fenixUsado) {
                fenixUsado = true;
                vida = 35;
                sucesos.add(mapa("tipo", "fenix", "vida", vida));
            }
            if (vida == 0) return terminar(false, sucesos);
            if (recibido > 0 && tengo(Ventaja.ESPINAS)) {
                boolean antes = enfurecido();
                vidaJefe = Math.max(0, vidaJefe - recibido / 2);
                sucesos.add(mapa("tipo", "espinas", "monto", recibido / 2, "vidaJefe", vidaJefe));
                if (vidaJefe == 0) return vencer(sucesos);
                if (!antes && enfurecido()) sucesos.add(mapa("tipo", "furia"));
            }
        }
        nuevoTurno();
        return respuesta(sucesos);
    }

    private Map<String, Object> vencer(List<Map<String, Object>> sucesos) {
        boolean nueva = premios.carta(jefe().carta());
        premios.experiencia(XP_POR_JEFE);
        mejor = Math.max(mejor, indice + 1);
        sucesos.add(mapa("tipo", "vencido", "jefe", jefe().id(), "carta", nueva ? jefe().carta() : ""));
        if (indice == Jefe.values().length - 1) {
            completadas++;
            return terminar(true, sucesos);
        }
        curarme(CURA_ENTRE_JEFES, sucesos);
        descanso = true;
        dados = new int[0];
        List<Ventaja> libres = new ArrayList<>(EnumSet.complementOf(EnumSet.copyOf(ventajas.isEmpty() ? EnumSet.noneOf(Ventaja.class) : ventajas)));
        List<Ventaja> tres = new ArrayList<>();
        while (tres.size() < 3) tres.add(libres.remove(azar.siguienteEntero(libres.size())));
        ofertas = List.copyOf(tres);
        return respuesta(sucesos);
    }

    private Map<String, Object> terminar(boolean cobra, List<Map<String, Object>> sucesos) {
        Jefe ultimo = jefe();
        Map<String, Object> fin = mapa("cobra", cobra, "jefe", ultimo.id(), "vencidos", indice + (cobra ? 1 : 0), "entrada", entrada,
                "completa", cobra && indice == Jefe.values().length - 1);
        long monto = cobra ? entrada * ultimo.pago / 100 : 0;
        List<Map<String, Object>> cartas = new ArrayList<>();
        if (cobra) {
            abonar.accept(monto);
            for (int i = 0; i < ultimo.cofres; i++) premios.cofre();
            for (int i = 0; i < ultimo.tiradas; i++) cartas.add(premios.tirada());
        } else {
            fin.put("perdido", indice == 0 ? 0 : entrada * Jefe.values()[indice - 1].pago / 100);
        }
        fin.put("monto", monto);
        fin.put("cofres", cobra ? ultimo.cofres : 0);
        fin.put("cartas", cartas);
        activa = false;
        descanso = false;
        dados = new int[0];
        ventajas.clear();
        ofertas = List.of();
        Map<String, Object> d = respuesta(sucesos);
        d.put("fin", fin);
        return d;
    }

    private void enPelea() {
        if (!activa) throw new IllegalStateException("No tienes ninguna carrera en marcha.");
        if (descanso) throw new IllegalStateException("Primero decide si cobras o sigues.");
    }

    private void enDescanso() {
        if (!activa || !descanso) throw new IllegalStateException("Todavía no has vencido a este jefe.");
    }

    private void conDados() {
        if (dados.length == 0) throw new IllegalStateException("Primero lanza los dados.");
    }

    /* ---------- lo que ve la página ---------- */
    private Map<String, Object> respuesta(List<Map<String, Object>> sucesos) {
        Map<String, Object> d = estado();
        d.put("sucesos", sucesos);
        return d;
    }

    public synchronized Map<String, Object> estado() {
        List<Map<String, Object>> jefes = new ArrayList<>();
        for (Jefe j : Jefe.values()) {
            jefes.add(mapa("id", j.id(), "nombre", j.nombre, "apodo", j.apodo, "regla", j.regla, "vida", j.vida, "pago", j.pago,
                    "cofres", j.cofres, "tiradas", j.tiradas, "carta", j.carta(), "tieneCarta", premios.tieneCarta(j.carta())));
        }
        List<Map<String, Object>> tabla = new ArrayList<>();
        for (Combinacion c : Combinacion.values()) tabla.add(mapa("nombre", c.nombre(), "base", c.base()));
        Map<String, Object> d = mapa("jefes", jefes, "combinaciones", tabla, "entradaMinima", ENTRADA_MINIMA,
                "entradaMaxima", entradaMaxima.getAsLong(), "mejor", mejor, "completadas", completadas);
        d.put("carrera", activa ? carrera() : null);
        return d;
    }

    private Map<String, Object> carrera() {
        Jefe j = jefe();
        Map<String, Object> d = mapa("entrada", entrada, "indice", indice, "descanso", descanso, "vida", vida, "vidaMaxima", vidaMaxima,
                "vidaJefe", vidaJefe, "vidaJefeMaxima", j.vida, "turno", turno, "golpe", golpe, "dormido", dormido(), "viento", hayViento(),
                "furia", vidaJefe > 0 && enfurecido(), "congelado", congelado, "relanzamientos", relanzamientos, "dados", lista(dados),
                "ventajas", ventajas.stream().map(CarreraJefes::describir).toList(), "ofertas", ofertas.stream().map(CarreraJefes::describir).toList());
        if (dados.length > 0) {
            Combinacion c = Combinacion.de(dados);
            d.put("combinacion", mapa("nombre", c.nombre(), "puntos", puntos(c), "indice", c.ordinal()));
        }
        if (descanso) d.put("botin", entrada * j.pago / 100);
        return d;
    }

    private static Map<String, Object> describir(Ventaja v) {
        return mapa("id", v.id(), "nombre", v.nombre, "texto", v.texto);
    }

    private static List<Long> lista(int[] n) {
        return Arrays.stream(n).mapToObj(x -> (long) x).toList();
    }

    private static Map<String, Object> mapa(Object... pares) {
        Map<String, Object> m = new LinkedHashMap<>();
        for (int i = 0; i < pares.length; i += 2) m.put((String) pares[i], pares[i + 1]);
        return m;
    }

    /* ---------- guardado: la carrera sigue donde la dejaste ---------- */
    @Override
    public String clave() { return "jefes"; }

    @Override
    public synchronized Map<String, Object> exportar() {
        Map<String, Object> d = mapa("mejor", mejor, "completadas", completadas);
        if (activa) {
            d.put("carrera", mapa("entrada", entrada, "indice", indice, "descanso", descanso ? 1 : 0, "vida", vida, "vidaMaxima", vidaMaxima,
                    "vidaJefe", vidaJefe, "turno", turno, "golpe", golpe, "congelado", congelado + 1, "relanzamientos", relanzamientos,
                    "dados", lista(dados), "fenixUsado", fenixUsado ? 1 : 0,
                    "ventajas", ventajas.stream().map(Ventaja::id).toList(), "ofertas", ofertas.stream().map(Ventaja::id).toList()));
        }
        return d;
    }

    @Override
    public synchronized void importar(Map<String, Object> datos) {
        mejor = Math.min(Jefe.values().length, Datos.entero(datos, "mejor", 0));
        completadas = Datos.entero(datos, "completadas", 0);
        ventajas.clear();
        ofertas = List.of();
        dados = new int[0];
        Map<String, Object> c = Datos.mapa(datos.get("carrera"));
        activa = !c.isEmpty();
        descanso = false;
        if (!activa) return;
        entrada = Math.min(1_000_000, Datos.largo(c, "entrada", 0));
        indice = Math.min(Jefe.values().length - 1, Datos.entero(c, "indice", 0));
        descanso = Datos.entero(c, "descanso", 0) == 1 && indice < Jefe.values().length - 1;
        vidaMaxima = Math.max(VIDA, Math.min(VIDA + 30, Datos.entero(c, "vidaMaxima", VIDA)));
        vida = Math.max(1, Math.min(vidaMaxima, Datos.entero(c, "vida", vidaMaxima)));
        for (String id : Datos.textos(c, "ventajas")) if (Ventaja.de(id) != null) ventajas.add(Ventaja.de(id));
        fenixUsado = Datos.entero(c, "fenixUsado", 0) == 1;
        vidaJefe = descanso ? 0 : Math.max(1, Math.min(jefe().vida, Datos.entero(c, "vidaJefe", jefe().vida)));
        turno = Math.max(1, Datos.entero(c, "turno", 1));
        golpe = Math.min(500, Datos.entero(c, "golpe", jefe().golpeMaximo));
        congelado = jefe() == Jefe.DRAGON ? Math.min(5, Datos.entero(c, "congelado", 0)) - 1 : -1;
        relanzamientos = Math.min(3, Datos.entero(c, "relanzamientos", RELANZAMIENTOS));
        if (c.get("dados") instanceof List<?> l && l.size() == 5 && l.stream().allMatch(x -> x instanceof Long n && n >= 1 && n <= 6)) {
            dados = l.stream().mapToInt(x -> ((Long) x).intValue()).toArray();
        }
        if (descanso) {
            List<Ventaja> tres = new ArrayList<>();
            for (String id : Datos.textos(c, "ofertas")) if (Ventaja.de(id) != null && !ventajas.contains(Ventaja.de(id))) tres.add(Ventaja.de(id));
            for (Ventaja v : Ventaja.values()) if (tres.size() < 3 && !ventajas.contains(v) && !tres.contains(v)) tres.add(v);
            ofertas = List.copyOf(tres.subList(0, 3));
        }
    }
}
