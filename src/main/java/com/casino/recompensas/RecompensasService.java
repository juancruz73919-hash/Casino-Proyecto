package com.casino.recompensas;

import com.casino.aleatorio.GeneradorAleatorio;
import com.casino.eventos.EventoRonda;
import com.casino.eventos.ObservadorRondas;
import com.casino.gacha.GachaService;
import com.casino.modelo.Billetera;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Todo lo que da ganas de seguir jugando: niveles, racha caliente, cofre por rondas, bote acumulado,
 * doble o nada, ruleta diaria y raspa de rescate. Escucha cada ronda que termina.
 * Los premios se deciden SIEMPRE aquí, en el servidor; la página solo los muestra.
 * Se guarda en memoria: se pierde al reiniciar el servidor, igual que el saldo.
 */
public class RecompensasService implements ObservadorRondas {

    public static final int RONDAS_POR_COFRE = 10;
    public static final long BOTE_INICIAL = 5_000;
    /** Cada ronda puede llevarse el bote con probabilidad apostado / esto (100 chelines = 1 entre 5.000). */
    public static final int DIVISOR_BOTE = 500_000;
    public static final long BONO_RACHA_MAXIMO = 2_000;
    public static final int DOBLES_MAXIMOS = 5;
    public static final long DOBLE_TOPE = 100_000;
    public static final long RESCATE_LIMITE = 100;
    public static final Duration RESCATE_ESPERA = Duration.ofMinutes(5);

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
    private long bote = BOTE_INICIAL;
    private long dobleMonto;         // 0 = no hay nada que doblar
    private int dobleVueltas;
    private LocalDate ultimaRuleta;
    private int diasSeguidos;
    private Instant ultimoRescate;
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
            mejorRacha = Math.max(mejorRacha, racha);
            int porcentaje = porcentajeRacha(racha);
            long bono = Math.min(BONO_RACHA_MAXIMO, ganancia * porcentaje / 100);
            if (bono > 0) {
                billetera.depositar(bono);
                novedades.add(novedad("racha", "monto", bono, "racha", racha, "porcentaje", porcentaje));
            }
            dobleMonto = e.pagado() <= DOBLE_TOPE ? e.pagado() : 0;
            dobleVueltas = 0;
        } else {
            if (ganancia < 0) racha = 0;
            dobleMonto = 0;
        }

        rondasCofre++;
        if (rondasCofre >= RONDAS_POR_COFRE) {
            rondasCofre = 0;
            cofres++;
            novedades.add(novedad("cofre", "cofres", cofres));
        }

        if (ganancia < 0) bote += Math.max(1, -ganancia / 10);
        if (azar.siguienteEntero(DIVISOR_BOTE) < e.apostado()) {
            billetera.depositar(bote);
            novedades.add(novedad("bote", "monto", bote));
            bote = BOTE_INICIAL;
        }

        sumarExperiencia(Niveles.XP_POR_RONDA + (ganancia > 0 ? Niveles.XP_EXTRA_POR_GANAR : 0));
    }

    private void sumarExperiencia(long puntos) {
        xp += puntos;
        while (xp >= Niveles.xpParaSubir(nivel)) {
            xp -= Niveles.xpParaSubir(nivel);
            long antes = Niveles.apuestaMaxima(nivel);
            nivel++;
            long premio = Niveles.PREMIO_POR_NIVEL * nivel;
            billetera.depositar(premio);
            long ahora = Niveles.apuestaMaxima(nivel);
            novedades.add(novedad("nivel", "nivel", nivel, "titulo", Niveles.titulo(nivel), "monto", premio,
                    "nuevoLimite", ahora > antes ? ahora : 0L));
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
                "racha", racha, "mejorRacha", mejorRacha, "bonoRacha", porcentajeRacha(racha),
                "cofres", cofres, "rondasCofre", rondasCofre, "rondasPorCofre", RONDAS_POR_COFRE, "bote", bote);
        d.put("doble", dobleMonto > 0 ? mapa("monto", dobleMonto, "vueltas", dobleVueltas, "maximo", DOBLES_MAXIMOS) : null);

        LocalDate hoy = LocalDate.now(reloj);
        boolean disponible = !hoy.equals(ultimaRuleta);
        List<Long> premios = new ArrayList<>();
        for (long p : RULETA_PREMIOS) premios.add(p);
        d.put("ruleta", mapa("disponible", disponible, "dia", disponible ? diaQueToca(hoy) : diasSeguidos,
                "porcentaje", porcentajeDia(disponible ? diaQueToca(hoy) : diasSeguidos), "premios", premios));

        d.put("rescate", mapa("disponible", puedeRescatar(), "segundos", segundosParaRescate(), "limite", RESCATE_LIMITE));
        return d;
    }

    /* ---------- cofre ---------- */
    public synchronized Map<String, Object> abrirCofre() {
        if (cofres <= 0) throw new IllegalStateException("Todavía no tienes ningún cofre.");
        cofres--;
        int suerte = azar.siguienteEntero(100);
        if (suerte < 20) {
            GachaService.Salida s = gacha.tirarGratis(jugadorId);
            return mapa("tipo", "carta", "carta", s.carta().id(), "nombre", s.carta().nombre(),
                    "rareza", s.carta().rareza(), "nueva", s.nueva(), "devuelve", s.devuelve());
        }
        long monto = suerte < 60 ? 200 : suerte < 85 ? 500 : suerte < 97 ? 1_500 : 5_000;
        billetera.depositar(monto);
        return mapa("tipo", "chelines", "monto", monto);
    }

    /* ---------- doble o nada ---------- */
    public synchronized Map<String, Object> doblar(String color) {
        if (!"rojo".equals(color) && !"negro".equals(color)) throw new IllegalArgumentException("Elige rojo o negro.");
        if (dobleMonto <= 0) throw new IllegalStateException("No hay ningún premio para doblar.");
        long monto = dobleMonto;
        if (!billetera.puedePagar(monto)) {
            dobleMonto = 0;
            throw new IllegalStateException("Ya gastaste ese premio, no se puede doblar.");
        }
        billetera.retirar(monto);
        String salio = azar.siguienteEntero(2) == 0 ? "rojo" : "negro";
        boolean acerto = salio.equals(color);
        if (acerto) {
            billetera.depositar(monto * 2);
            dobleVueltas++;
            dobleMonto = dobleVueltas >= DOBLES_MAXIMOS || monto * 2 > DOBLE_TOPE ? 0 : monto * 2;
        } else {
            dobleMonto = 0;
        }
        return mapa("carta", salio, "acerto", acerto, "apostado", monto, "premio", acerto ? monto * 2 : 0L);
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
    private long segundosParaRescate() {
        if (ultimoRescate == null) return 0;
        long faltan = Duration.between(reloj.instant(), ultimoRescate.plus(RESCATE_ESPERA)).toMillis();
        return faltan <= 0 ? 0 : (faltan + 999) / 1000;
    }

    private boolean puedeRescatar() {
        return billetera.getSaldo() < RESCATE_LIMITE && segundosParaRescate() == 0;
    }

    public synchronized Map<String, Object> rescatar() {
        if (billetera.getSaldo() >= RESCATE_LIMITE) {
            throw new IllegalStateException("El cartón de rescate es para cuando tienes menos de " + RESCATE_LIMITE + " chelines.");
        }
        if (segundosParaRescate() > 0) throw new IllegalStateException("El cartón de rescate aún se está recargando.");
        int suerte = azar.siguienteEntero(100);
        long monto = suerte < 55 ? 100 : suerte < 85 ? 200 : suerte < 98 ? 300 : 2_000;
        billetera.depositar(monto);
        ultimoRescate = reloj.instant();
        return mapa("monto", monto);
    }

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
