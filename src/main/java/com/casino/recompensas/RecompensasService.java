package com.casino.recompensas;

import com.casino.aleatorio.GeneradorAleatorio;
import com.casino.eventos.EventoRonda;
import com.casino.eventos.ObservadorRondas;
import com.casino.gacha.BonoCarta;
import com.casino.gacha.GachaService;
import com.casino.guardado.Datos;
import com.casino.guardado.Guardable;
import com.casino.modelo.Billetera;
import com.casino.mejoras.MejorasService;
import com.casino.tienda.TiendaService;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.LongSupplier;
import java.util.function.ToIntFunction;
import java.util.function.Predicate;

/**
 * Todo lo que da ganas de seguir jugando: niveles, racha caliente, cofre por rondas, bote acumulado,
 * doble o nada, ruleta diaria y raspa de rescate. Escucha cada ronda que termina.
 * Los premios se deciden SIEMPRE aquí, en el servidor; la página solo los muestra.
 * También lleva el modo fiebre y el reto del zorro. Se guarda en la partida.
 */
public class RecompensasService implements ObservadorRondas, Guardable {

    public static final int RONDAS_POR_COFRE = 10;
    public static final long BOTE_INICIAL = 5_000;
    /** Cada ronda puede llevarse el bote con probabilidad apostado / esto (100 chelines = 1 entre 5.000). */
    public static final int DIVISOR_BOTE = 500_000;
    public static final long BONO_RACHA_MAXIMO = 2_000;
    public static final int DOBLES_MAXIMOS = 5;
    public static final long DOBLE_TOPE = 100_000;
    public static final long RESCATE_LIMITE = 500;
    /** Volver a tener esto después de un cartón de rescate cuenta como remontada (para los logros). */
    public static final long REMONTADA = 5_000;
    public static final int RONDAS_POR_COFRE_CON_LLAVE = 8;

    /** Lo que se puede arriesgar en el doble y el triple, según la mejora Mesa alta. */
    private static final long[] TOPES_RIESGO = {DOBLE_TOPE, 250_000, 1_000_000};
    public static final int TRIPLE_CARTAS = 3;                    // una de ellas gana, y paga ×3: es justo
    public static final long RED_MAXIMO = 20_000;
    /** Multiplicador de la fiebre, en centésimas, según la mejora Fiebre intensa. */
    private static final int[] FIEBRE_MULTIPLICADOR = {200, 250, 300, 400};
    private static final int FIEBRE_SEGUNDOS_POR_MEJORA = 15;

    public static final int FIEBRE_POR_RONDA = 8;                 // % de la barra
    public static final int FIEBRE_EXTRA_POR_GANAR = 4;
    public static final Duration FIEBRE_DURACION = Duration.ofSeconds(60);
    public static final long FIEBRE_TOPE_POR_NIVEL = 2_000;       // máximo de regalo por fiebre: esto × nivel

    public static final int JEFE_CADA = 5;                        // niveles
    public static final int JEFE_ESPERA = 10;                     // partidas para reintentar si pierdes
    public static final long JEFE_PREMIO_POR_NIVEL = 1_000;
    /** Máscara única que da cada jefe. Después de la última, los jefes dan solo chelines. */
    private static final List<String> MASCARAS = List.of("roja", "dorada", "negra", "sakura");

    private static final int[] BONO_POR_RACHA = {0, 0, 5, 10, 15, 25};   // % de lo ganado de más
    private static final long[] RULETA_PREMIOS = {100, 200, 300, 500, 750, 1_000, 2_000, 5_000};
    private static final int[] RULETA_PESOS = {22, 22, 18, 16, 10, 7, 4, 1};

    private final String jugadorId;
    private final Billetera billetera;
    private final GachaService gacha;
    private final GeneradorAleatorio azar;
    private final Clock reloj;

    private int nivel = 1;
    private long xp;                 // dentro del nivel actual
    private int racha;
    private int mejorRacha;
    private int rondasCofre;
    private int cofres;
    private final Cofres suerteCofres = new Cofres();   // rango y piedad
    private long bote = BOTE_INICIAL;
    private long dobleMonto;         // 0 = no hay nada que doblar
    private int dobleVueltas;
    private LocalDate ultimaRuleta;
    private int diasSeguidos;
    private boolean enRemontada;     // usó un cartón de rescate y todavía no se ha recuperado
    private int remontadas;
    private LongSupplier enJuego = () -> 0;                  // lo apostado en rondas sin terminar
    private Predicate<String> amuletos = (id) -> false;      // qué amuletos de la tienda lleva puestos
    private ToIntFunction<String> mejora = (id) -> 0;        // nivel de cada mejora del árbol
    private ToIntFunction<String> maestria = (juego) -> 0;   // % extra por la maestría de esa mesa
    private ToIntFunction<String> festival = (juego) -> 0;   // % extra si esa mesa está de festival
    private int triplesGanados;
    private int festivalesGanados;
    private int fiebreCarga;         // 0 a 100
    private Instant fiebreHasta;     // null = sin fiebre
    private long fiebreDado;         // regalado en la fiebre actual
    private int jefesVencidos;
    private int jefeEspera;
    private DueloZorro duelo;
    private String mascara = "";
    private final List<Map<String, Object>> novedades = new ArrayList<>();

    public RecompensasService(String jugadorId, Billetera billetera, GachaService gacha,
                              GeneradorAleatorio azar, Clock reloj) {
        this.jugadorId = jugadorId;
        this.billetera = billetera;
        this.gacha = gacha;
        this.azar = azar;
        this.reloj = reloj;
    }

    public synchronized long apuestaMaxima() {
        return Niveles.apuestaMaxima(nivel);
    }

    @Override
    public synchronized void alTerminarRonda(EventoRonda e) {
        if (!jugadorId.equals(e.jugadorId())) return;
        long ganancia = e.pagado() - e.apostado();

        // Racha: ganar la sube, perder la apaga y empatar la deja igual
        if (ganancia > 0) {
            racha++;
            int multiplicador = Niveles.multiplicador(nivel);
            long porNivel = ganancia * (multiplicador - 100) / 100;
            if (porNivel > 0) {
                billetera.depositar(porNivel);
                novedades.add(novedad("multiplicador", "monto", porNivel, "centesimas", multiplicador));
            }
            bonoMesa("maestria", ganancia, maestria.applyAsInt(e.juegoId()));
            if (bonoMesa("festival", ganancia, festival.applyAsInt(e.juegoId()))) festivalesGanados++;
            bonoMesa("mano", ganancia, gacha.bonoEnMesa(jugadorId, e.juegoId()));
            mejorRacha = Math.max(mejorRacha, racha);
            int porcentaje = porcentajeRacha(racha);
            long bono = Math.min(BONO_RACHA_MAXIMO, ganancia * porcentaje / 100);
            if (bono > 0) {
                billetera.depositar(bono);
                novedades.add(novedad("racha", "monto", bono, "racha", racha, "porcentaje", porcentaje));
            }
            if (fiebreActiva()) {        // premio multiplicado (×2 sin mejoras), con un tope por fiebre
                long extra = Math.min(ganancia * (fiebreMultiplicador() - 100) / 100, fiebreTope() - fiebreDado);
                if (extra > 0) {
                    fiebreDado += extra;
                    billetera.depositar(extra);
                    novedades.add(novedad("fiebre", "monto", extra, "centesimas", fiebreMultiplicador()));
                }
            }
            dobleMonto = e.pagado() <= topeRiesgo() ? e.pagado() : 0;
            dobleVueltas = 0;
        } else {
            if (ganancia < 0) bonoMesa("consuelo", -ganancia, cartas(BonoCarta.Tipo.CONSUELO));
            if (ganancia < 0) racha = mejora.applyAsInt(MejorasService.ESCUDO) > 0 ? racha / 2 : 0;
            dobleMonto = 0;
        }

        if (!fiebreActiva() && fiebreCarga < 100) {
            int carga = conAmuleto(TiendaService.AMULETO_FAROL, 50, FIEBRE_POR_RONDA + (ganancia > 0 ? FIEBRE_EXTRA_POR_GANAR : 0));
            fiebreCarga = Math.min(100, fiebreCarga + carga * (100 + 20 * mejora.applyAsInt(MejorasService.FIEBRE_CARGA) + cartas(BonoCarta.Tipo.FIEBRE)) / 100);
        }
        if (jefeEspera > 0) jefeEspera--;

        rondasCofre++;
        if (rondasCofre >= rondasPorCofre()) {
            rondasCofre = 0;
            cofres++;
            novedades.add(novedad("cofre", "cofres", cofres));
        }

        if (ganancia < 0) bote += Math.max(1, -ganancia / 10);
        if (azar.siguienteEntero(DIVISOR_BOTE) < e.apostado() * (100 + cartas(BonoCarta.Tipo.BOTE)) / 100) {
            billetera.depositar(bote);
            novedades.add(novedad("bote", "monto", bote));
            bote = BOTE_INICIAL;
        }

        int puntos = conAmuleto(TiendaService.AMULETO_GATO, 25,
                (int) (Niveles.XP_POR_RONDA + (ganancia > 0 ? Niveles.XP_EXTRA_POR_GANAR : 0)));
        sumarExperiencia(puntos * (100 + 10L * mejora.applyAsInt(MejorasService.EXPERIENCIA) + cartas(BonoCarta.Tipo.EXPERIENCIA)) / 100);

        if (enRemontada && billetera.getSaldo() >= REMONTADA) {
            enRemontada = false;
            remontadas++;
        }
    }

    /** Paga un % de lo ganado (o de lo perdido, si es un consuelo) y lo anota. Los extras se suman entre sí: ninguno multiplica a otro. */
    private boolean bonoMesa(String tipo, long ganancia, int porcentaje) {
        long monto = ganancia * porcentaje / 100;
        if (monto <= 0) return false;
        billetera.depositar(monto);
        novedades.add(novedad(tipo, "monto", monto, "porcentaje", porcentaje));
        return true;
    }

    /** Otro servicio cuenta algo al jugador; si trae "monto", se abona. */
    public synchronized void avisar(Map<String, Object> novedad) {
        if (novedad.get("monto") instanceof Long monto && monto > 0) billetera.depositar(monto);
        novedades.add(novedad);
    }

    /** Experiencia ganada fuera de las mesas (la carrera de jefes). */
    public synchronized void darExperiencia(long puntos) {
        sumarExperiencia(puntos);
    }

    private void sumarExperiencia(long puntos) {
        novedades.add(novedad("xp", "puntos", puntos));
        xp += puntos;
        while (xp >= Niveles.xpParaSubir(nivel)) {
            xp -= Niveles.xpParaSubir(nivel);
            long antes = Niveles.apuestaMaxima(nivel);
            nivel++;
            long premio = Niveles.PREMIO_POR_NIVEL * nivel;
            billetera.depositar(premio);
            long ahora = Niveles.apuestaMaxima(nivel);
            novedades.add(novedad("nivel", "nivel", nivel, "titulo", Niveles.titulo(nivel), "monto", premio,
                    "nuevoLimite", ahora > antes ? ahora : 0L,
                    "multiplicadorAntes", Niveles.multiplicador(nivel - 1), "multiplicador", Niveles.multiplicador(nivel),
                    "xpSiguiente", Niveles.xpParaSubir(nivel), "jefe", nivel % JEFE_CADA == 0));
        }
    }

    /** Devuelve lo que pasó desde la última vez (subidas de nivel, bonos...) y lo olvida. */
    public synchronized List<Map<String, Object>> recogerNovedades() {
        List<Map<String, Object>> copia = List.copyOf(novedades);
        novedades.clear();
        return copia;
    }

    public synchronized Map<String, Object> estado() {
        Map<String, Object> d = mapa("saldo", billetera.getSaldo(), "nivel", nivel, "titulo", Niveles.titulo(nivel),
                "xp", xp, "xpSiguiente", Niveles.xpParaSubir(nivel), "apuestaMaxima", apuestaMaxima(),
                "multiplicador", Niveles.multiplicador(nivel), "racha", racha, "mejorRacha", mejorRacha, "bonoRacha", porcentajeRacha(racha),
                "cofres", cofres, "rondasCofre", rondasCofre, "rondasPorCofre", rondasPorCofre(), "bote", bote);
        d.put("limites", Niveles.limites());
        d.put("piedadCofres", suerteCofres.piedad());
        d.put("rangosCofre", Cofres.probabilidades());
        d.put("doble", dobleMonto > 0 ? mapa("monto", dobleMonto, "vueltas", dobleVueltas, "maximo", DOBLES_MAXIMOS,
                "triple", tieneTriple(), "red", porcentajeRed()) : null);

        LocalDate hoy = LocalDate.now(reloj);
        boolean disponible = !hoy.equals(ultimaRuleta);
        List<Long> premios = new ArrayList<>();
        for (long p : RULETA_PREMIOS) premios.add(p);
        d.put("ruleta", mapa("disponible", disponible, "dia", disponible ? diaQueToca(hoy) : diasSeguidos,
                "porcentaje", porcentajeDia(disponible ? diaQueToca(hoy) : diasSeguidos), "premios", premios));

        d.put("fiebre", mapa("carga", fiebreCarga, "milisegundos", fiebreRestante(), "duracion", fiebreDuracion().toMillis(),
                "tope", fiebreTope(), "dado", fiebreDado, "centesimas", fiebreMultiplicador()));
        d.put("jefe", estadoJefe());
        d.put("rescate", mapa("disponible", puedeRescatar(), "limite", RESCATE_LIMITE));
        return d;
    }

    /* ---------- cofre ---------- */
    /** Un cofre de regalo (lo dan las misiones diarias). */
    public synchronized void regalarCofre() {
        cofres++;
    }

    public synchronized Map<String, Object> abrirCofre() {
        if (cofres <= 0) throw new IllegalStateException("Todavía no tienes ningún cofre.");
        cofres--;
        Cofres.Contenido dentro = suerteCofres.abrir(azar);
        long monto = dentro.monto() * (new int[] {100, 125, 150, 200}[mejora.applyAsInt(MejorasService.COFRE)] + cartas(BonoCarta.Tipo.COFRES)) / 100;
        billetera.depositar(monto);
        Map<String, Object> carta = null;
        if (dentro.cartaMinima() != null) {
            GachaService.Salida s = gacha.tirarGratis(jugadorId, dentro.cartaMinima());
            carta = mapa("id", s.carta().id(), "nombre", s.carta().nombre(), "rareza", s.carta().rareza(),
                    "nueva", s.nueva(), "devuelve", s.devuelve());
        }
        return mapa("rango", dentro.rango(), "monto", monto, "carta", carta, "cofres", cofres);
    }

    /* ---------- modo fiebre ---------- */
    private long fiebreRestante() {
        return fiebreHasta == null ? 0 : Math.max(0, Duration.between(reloj.instant(), fiebreHasta).toMillis());
    }

    private int fiebreMultiplicador() {
        return FIEBRE_MULTIPLICADOR[mejora.applyAsInt(MejorasService.FIEBRE_MULTI)];
    }

    private Duration fiebreDuracion() {
        return FIEBRE_DURACION.plusSeconds((long) FIEBRE_SEGUNDOS_POR_MEJORA * mejora.applyAsInt(MejorasService.FIEBRE_TIEMPO));
    }

    private long fiebreTope() {
        return FIEBRE_TOPE_POR_NIVEL * nivel * (1 + mejora.applyAsInt(MejorasService.FIEBRE_TOPE));
    }

    private boolean fiebreActiva() {
        return fiebreRestante() > 0;
    }

    /** La página lo llama sola en cuanto la barra se llena: así los segundos cuentan desde que el jugador la ve. */
    public synchronized Map<String, Object> encenderFiebre() {
        if (fiebreActiva()) throw new IllegalStateException("La fiebre ya está encendida.");
        if (fiebreCarga < 100) throw new IllegalStateException("La barra de fiebre todavía no está llena.");
        fiebreCarga = 0;
        fiebreDado = 0;
        fiebreHasta = reloj.instant().plus(fiebreDuracion());
        return mapa("milisegundos", fiebreRestante());
    }

    /* ---------- el jefe de la casa ---------- */
    private int nivelJefe() {
        return JEFE_CADA * (jefesVencidos + 1);
    }

    private int palabraJefe() {
        return Math.max(38, 50 - 4 * jefesVencidos);   // cada zorro miente un poco más
    }

    private String mascaraJefe() {
        return jefesVencidos < MASCARAS.size() ? MASCARAS.get(jefesVencidos) : "";
    }

    private Map<String, Object> estadoJefe() {
        Map<String, Object> d = mapa("nivel", nivelJefe(), "desbloqueado", nivel >= nivelJefe(), "espera", jefeEspera,
                "premio", JEFE_PREMIO_POR_NIVEL * nivelJefe(), "mascara", mascaraJefe(), "palabra", palabraJefe(),
                "mascaras", MASCARAS.subList(0, Math.min(jefesVencidos, MASCARAS.size())), "puesta", mascara);
        d.put("duelo", duelo == null ? null : estadoDuelo());
        return d;
    }

    private Map<String, Object> estadoDuelo() {
        return mapa("mios", duelo.mios, "suyos", duelo.suyos, "pista", duelo.pista, "para", DueloZorro.PARA_GANAR);
    }

    /** Empieza el duelo, o sigue el que quedó a medias. */
    public synchronized Map<String, Object> retarJefe() {
        if (duelo == null) {
            if (nivel < nivelJefe()) throw new IllegalStateException("El zorro te espera en el nivel " + nivelJefe() + ".");
            if (jefeEspera > 0) throw new IllegalStateException("Juega " + jefeEspera + " partidas más para volver a retarlo.");
            duelo = DueloZorro.nuevo(palabraJefe(), azar);
        }
        return estadoDuelo();
    }

    public synchronized Map<String, Object> jugarJefe(String sena) {
        if (duelo == null) throw new IllegalStateException("No hay ningún duelo en curso.");
        DueloZorro.Jugada j = duelo.jugar(sena, azar);
        Map<String, Object> d = estadoDuelo();
        d.put("zorro", j.zorro());
        d.put("resultado", j.resultado());
        d.put("terminado", duelo.terminado());
        if (duelo.terminado()) {
            boolean gano = duelo.mios > duelo.suyos;
            d.put("gano", gano);
            if (gano) {
                long premio = JEFE_PREMIO_POR_NIVEL * nivelJefe();
                String nueva = mascaraJefe();
                billetera.depositar(premio);
                if (!nueva.isEmpty()) mascara = nueva;
                jefesVencidos++;
                d.put("premio", premio);
                d.put("mascara", nueva);
            } else {
                jefeEspera = JEFE_ESPERA;
                d.put("espera", jefeEspera);
            }
            duelo = null;
        }
        return d;
    }

    public synchronized void ponerMascara(String cual) {
        if (!cual.isEmpty() && (MASCARAS.indexOf(cual) < 0 || MASCARAS.indexOf(cual) >= jefesVencidos)) {
            throw new IllegalArgumentException("Todavía no tienes esa máscara.");
        }
        mascara = cual;
    }

    /* ---------- guardado ---------- */
    @Override
    public String clave() { return "recompensas"; }

    @Override
    public synchronized Map<String, Object> exportar() {
        return mapa("nivel", nivel, "xp", xp, "racha", racha, "mejorRacha", mejorRacha, "rondasCofre", rondasCofre,
                "cofres", cofres, "suerteCofres", suerteCofres.exportar(), "bote", bote, "ultimaRuleta", ultimaRuleta == null ? "" : ultimaRuleta.toString(),
                "diasSeguidos", diasSeguidos, "enRemontada", enRemontada ? 1 : 0, "remontadas", remontadas,
                "fiebreCarga", fiebreCarga, "fiebreHasta", fiebreActiva() ? fiebreHasta.toString() : "", "fiebreDado", fiebreDado,
                "jefesVencidos", jefesVencidos, "jefeEspera", jefeEspera, "mascara", mascara,
                "triplesGanados", triplesGanados, "festivalesGanados", festivalesGanados,
                "duelo", duelo == null ? null : mapa("mios", duelo.mios, "suyos", duelo.suyos, "pista", duelo.pista));
    }

    @Override
    public synchronized void importar(Map<String, Object> d) {
        nivel = Math.max(1, Datos.entero(d, "nivel", 1));
        xp = Math.min(Datos.largo(d, "xp", 0), Niveles.xpParaSubir(nivel) - 1);
        racha = Datos.entero(d, "racha", 0);
        mejorRacha = Datos.entero(d, "mejorRacha", 0);
        rondasCofre = Datos.entero(d, "rondasCofre", 0);
        cofres = Datos.entero(d, "cofres", 0);
        suerteCofres.importar(Datos.mapa(d.get("suerteCofres")));
        bote = Math.max(BOTE_INICIAL, Datos.largo(d, "bote", BOTE_INICIAL));
        ultimaRuleta = Datos.fecha(d, "ultimaRuleta");
        diasSeguidos = Datos.entero(d, "diasSeguidos", 0);
        enRemontada = Datos.entero(d, "enRemontada", 0) == 1;
        remontadas = Datos.entero(d, "remontadas", 0);
        fiebreCarga = Math.min(100, Datos.entero(d, "fiebreCarga", 0));
        fiebreHasta = Datos.instante(d, "fiebreHasta");
        fiebreDado = Datos.largo(d, "fiebreDado", 0);
        jefesVencidos = Datos.entero(d, "jefesVencidos", 0);
        jefeEspera = Datos.entero(d, "jefeEspera", 0);
        triplesGanados = Datos.entero(d, "triplesGanados", 0);
        festivalesGanados = Datos.entero(d, "festivalesGanados", 0);
        mascara = "";
        try { ponerMascara(Datos.texto(d, "mascara")); } catch (IllegalArgumentException e) { /* máscara desconocida */ }
        Map<String, Object> du = Datos.mapa(d.get("duelo"));
        String pista = Datos.texto(du, "pista");
        duelo = DueloZorro.SENAS.contains(pista) ? new DueloZorro(palabraJefe(), Math.min(2, Datos.entero(du, "mios", 0)),
                Math.min(2, Datos.entero(du, "suyos", 0)), pista) : null;
        dobleMonto = 0;
        dobleVueltas = 0;
        novedades.clear();
    }

    /* ---------- doble o nada ---------- */
    public synchronized Map<String, Object> doblar(String color) {
        if (!"rojo".equals(color) && !"negro".equals(color)) throw new IllegalArgumentException("Elige rojo o negro.");
        if (dobleMonto <= 0) throw new IllegalStateException("No hay ningún premio para doblar.");
        long monto = retirarRiesgo();
        String salio = azar.siguienteEntero(2) == 0 ? "rojo" : "negro";
        boolean acerto = salio.equals(color);
        if (acerto) {
            billetera.depositar(monto * 2);
            dobleVueltas++;
            dobleMonto = dobleVueltas >= DOBLES_MAXIMOS || monto * 2 > topeRiesgo() ? 0 : monto * 2;
        } else {
            dobleMonto = 0;
        }
        return mapa("carta", salio, "acerto", acerto, "apostado", monto, "premio", acerto ? monto * 2 : 0L,
                "recupera", acerto ? 0L : tenderRed(monto));
    }

    private long topeRiesgo() {
        return TOPES_RIESGO[mejora.applyAsInt(MejorasService.MESA_ALTA)];
    }

    private long retirarRiesgo() {
        long monto = dobleMonto;
        if (!billetera.puedePagar(monto)) {
            dobleMonto = 0;
            throw new IllegalStateException("Ya gastaste ese premio, no se puede arriesgar.");
        }
        billetera.retirar(monto);
        return monto;
    }

    private int porcentajeRed() {
        return 10 * mejora.applyAsInt(MejorasService.RED);
    }

    private long tenderRed(long perdido) {
        long vuelve = Math.min(RED_MAXIMO, perdido * porcentajeRed() / 100);
        if (vuelve > 0) billetera.depositar(vuelve);
        return vuelve;
    }

    /* ---------- triple o nada ---------- */
    private boolean tieneTriple() {
        return mejora.applyAsInt(MejorasService.TRIPLE) > 0;
    }

    /** Tres cartas boca abajo y una premiada, que triplica. Gane o pierda, ya no se puede arriesgar más. */
    public synchronized Map<String, Object> triplicar(int elegida) {
        if (!tieneTriple()) throw new IllegalStateException("Desbloquea el triple o nada en el árbol de mejoras.");
        if (elegida < 0 || elegida >= TRIPLE_CARTAS) throw new IllegalArgumentException("Elige una de las tres cartas.");
        if (dobleMonto <= 0) throw new IllegalStateException("No hay ningún premio para triplicar.");
        long monto = retirarRiesgo();
        dobleMonto = 0;
        int premiada = azar.siguienteEntero(TRIPLE_CARTAS);
        boolean acerto = premiada == elegida;
        if (acerto) {
            billetera.depositar(monto * 3);
            triplesGanados++;
        }
        return mapa("premiada", premiada, "acerto", acerto, "apostado", monto, "premio", acerto ? monto * 3 : 0L,
                "recupera", acerto ? 0L : tenderRed(monto));
    }

    public synchronized void plantarDoble() {
        dobleMonto = 0;
    }

    /* ---------- ruleta diaria ---------- */
    public synchronized Map<String, Object> girarDiaria() {
        LocalDate hoy = LocalDate.now(reloj);
        if (hoy.equals(ultimaRuleta)) throw new IllegalStateException("Ya giraste hoy. Vuelve mañana.");
        diasSeguidos = diaQueToca(hoy);
        ultimaRuleta = hoy;
        int indice = sortear(RULETA_PESOS);
        long monto = RULETA_PREMIOS[indice] * porcentajeDia(diasSeguidos) / 100;
        billetera.depositar(monto);
        return mapa("indice", indice, "monto", monto, "dia", diasSeguidos, "porcentaje", porcentajeDia(diasSeguidos));
    }

    private int diaQueToca(LocalDate hoy) {
        return ultimaRuleta != null && ultimaRuleta.plusDays(1).equals(hoy) ? diasSeguidos + 1 : 1;
    }

    private static long porcentajeDia(int dia) {
        return 100 + 25L * (Math.max(1, Math.min(dia, 5)) - 1);
    }

    /* ---------- raspa de rescate ---------- */
    /** Lo apostado en una ronda abierta cuenta como tuyo: no vale vaciar el saldo apostando para pedir cartones. */
    private boolean puedeRescatar() {
        return billetera.getSaldo() + enJuego.getAsLong() < RESCATE_LIMITE;
    }

    /** Las veces que haga falta, sin esperas, mientras te queden menos de RESCATE_LIMITE chelines. */
    public synchronized Map<String, Object> rescatar() {
        if (!puedeRescatar()) {
            throw new IllegalStateException("El cartón gratis es para cuando te quedan menos de " + RESCATE_LIMITE + " chelines.");
        }
        int suerte = azar.siguienteEntero(100);
        long monto = suerte < 50 ? 200 : suerte < 83 ? 300 : suerte < 98 ? 500 : 2_000;
        billetera.depositar(monto);
        enRemontada = true;
        return mapa("monto", monto);
    }

    /* ---------- amuletos y datos para los logros ---------- */
    public void conectar(LongSupplier enJuego, Predicate<String> amuletos) {
        this.enJuego = enJuego;
        this.amuletos = amuletos;
    }

    /** Enlaza el árbol de mejoras y los extras de cada mesa. Sin llamarlo, todo funciona sin ventajas. */
    public void conectarProgreso(ToIntFunction<String> mejora, ToIntFunction<String> maestria, ToIntFunction<String> festival) {
        this.mejora = mejora;
        this.maestria = maestria;
        this.festival = festival;
    }

    /** Lo que suman las cartas que lleva en la mano para ese bono, en %. */
    private int cartas(BonoCarta.Tipo tipo) {
        return gacha.bono(jugadorId, tipo);
    }

    private int conAmuleto(String id, int porcentaje, int base) {
        return amuletos.test(id) ? base + base * porcentaje / 100 : base;
    }

    private int rondasPorCofre() {
        return amuletos.test(TiendaService.AMULETO_LLAVE) ? RONDAS_POR_COFRE_CON_LLAVE : RONDAS_POR_COFRE;
    }

    public synchronized long nivel() { return nivel; }
    public synchronized long mejorRacha() { return mejorRacha; }
    public synchronized long jefesVencidos() { return jefesVencidos; }
    public synchronized long remontadas() { return remontadas; }
    public synchronized long triplesGanados() { return triplesGanados; }
    public synchronized long festivalesGanados() { return festivalesGanados; }

    /* ---------- utilidades ---------- */
    private static int porcentajeRacha(int racha) {
        return BONO_POR_RACHA[Math.min(racha, BONO_POR_RACHA.length - 1)];
    }

    private int sortear(int[] pesos) {
        int total = 0;
        for (int p : pesos) total += p;
        int n = azar.siguienteEntero(total);
        for (int i = 0; i < pesos.length; i++) {
            n -= pesos[i];
            if (n < 0) return i;
        }
        return pesos.length - 1;
    }

    private static Map<String, Object> novedad(String tipo, Object... pares) {
        Map<String, Object> m = mapa(pares);
        m.put("tipo", tipo);
        return m;
    }

    private static Map<String, Object> mapa(Object... pares) {
        Map<String, Object> m = new LinkedHashMap<>();
        for (int i = 0; i < pares.length; i += 2) m.put((String) pares[i], pares[i + 1]);
        return m;
    }
}
