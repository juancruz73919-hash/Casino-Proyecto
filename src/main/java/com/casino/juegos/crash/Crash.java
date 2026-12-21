package com.casino.juegos.crash;

import com.casino.aleatorio.GeneradorAleatorio;
import com.casino.juegos.Accion;
import com.casino.juegos.EstadoJuego;
import com.casino.juegos.Juego;
import com.casino.modelo.Apuesta;
import com.casino.modelo.ResultadoJuego;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.function.LongSupplier;

/**
 * Cohete (crash). El multiplicador sube con el tiempo: x = e^(0,1 · segundos). El jugador debe
 * "retirar" antes de que el cohete explote; si explota antes, pierde la apuesta.
 *
 * El RELOJ ES DEL SERVIDOR: el cohete despega CUENTA_ATRAS_MS después de crear la ronda y el
 * punto de explosión se decide al empezar y no se revela hasta que la ronda termina. El navegador
 * solo dibuja la curva y pregunta ("ver") para enterarse de si ya explotó.
 *
 * Acciones:  "retirar" (cobras apuesta x multiplicador actual)  ·  "ver" (consulta el estado).
 *
 * Punto de explosión: P(explota en x o más) = 0,96 / x, así que cobrando en cualquier multiplicador
 * el retorno teórico es 96% (MARGEN_CASA). Hay 4% de rondas que explotan nada más despegar.
 * Todo se maneja en centésimas (250 = x2.50) para no usar decimales.
 */
public class Crash implements Juego {
    public static final String RETIRAR = "retirar";
    public static final String VER = "ver";

    private static final int CRECIMIENTO_MILESIMAS = 100;      // k = 0,100 por segundo
    private static final long CUENTA_ATRAS_MS = 2500;
    private static final int MARGEN_CASA_DIEZMILESIMAS = 400;  // 4%
    private static final int MAX_CENTESIMAS = 10_000;          // tope: x100
    private static final int RESOLUCION = 1_000_000;

    private final GeneradorAleatorio generador;
    private final LongSupplier reloj; // nanosegundos (se puede sustituir en pruebas)

    private Apuesta apuesta;
    private boolean terminada = true;
    private ResultadoJuego resultado;
    private long despegueNanos;
    private int caidaCentesimas;
    private Integer cobroCentesimas; // null si no llegó a cobrar

    public Crash(GeneradorAleatorio generador) {
        this(generador, System::nanoTime);
    }

    public Crash(GeneradorAleatorio generador, LongSupplier reloj) {
        this.generador = generador;
        this.reloj = reloj;
    }

    @Override
    public String getId() { return "crash"; }

    @Override
    public String getNombre() { return "Cohete"; }

    @Override
    public void iniciarRonda(Apuesta apuesta) {
        this.apuesta = apuesta;
        this.resultado = null;
        this.cobroCentesimas = null;
        this.caidaCentesimas = sortearCaida();
        this.despegueNanos = reloj.getAsLong() + CUENTA_ATRAS_MS * 1_000_000L;
        this.terminada = false;
    }

    /** P(caida >= x) = 0,96 / x. Con probabilidad MARGEN_CASA sale 1,00 (explota al despegar). */
    private int sortearCaida() {
        int u = generador.siguienteEntero(RESOLUCION);               // 0 .. 999 999
        long numerador = 100L * (10_000 - MARGEN_CASA_DIEZMILESIMAS) * RESOLUCION;
        long denominador = 10_000L * (RESOLUCION - u);
        long centesimas = numerador / denominador;
        return (int) Math.max(100, Math.min(MAX_CENTESIMAS, centesimas));
    }

    /** Multiplicador (en centésimas) tras tNanos desde el despegue. Antes de despegar vale 100. */
    private static int centesimasEn(long tNanos) {
        if (tNanos <= 0) return 100;
        double segundos = Math.min(tNanos / 1e9, 200);
        return (int) Math.floor(Math.exp(CRECIMIENTO_MILESIMAS / 1000.0 * segundos) * 100);
    }

    /** Si el cohete ya explotó (y nadie cobró), cierra la ronda como pérdida. */
    private void actualizar() {
        if (terminada) return;
        long t = reloj.getAsLong() - despegueNanos;
        if (t >= 0 && centesimasEn(t) >= caidaCentesimas) {
            resultado = new ResultadoJuego(ResultadoJuego.Tipo.PIERDE, 0,
                    "¡El cohete explotó en ×" + formato(caidaCentesimas) + "! Perdiste tu apuesta.");
            terminada = true;
        }
    }

    @Override
    public void ejecutarAccion(Accion accion) {
        if (terminada) {
            throw new IllegalStateException("No hay una ronda en curso");
        }
        String nombre = accion.nombre();
        if (!RETIRAR.equals(nombre) && !VER.equals(nombre)) {
            throw new IllegalArgumentException("Acción no válida en el cohete: " + nombre);
        }
        actualizar();
        if (terminada || VER.equals(nombre)) {
            return; // explotó antes de que actuaras, o solo estabas mirando
        }
        long t = reloj.getAsLong() - despegueNanos;
        if (t < 0) {
            throw new IllegalStateException("El cohete aún no ha despegado");
        }
        int centesimas = centesimasEn(t); // aquí siempre es menor que caidaCentesimas
        long pago = apuesta.monto() * centesimas / 100;
        cobroCentesimas = centesimas;
        ResultadoJuego.Tipo tipo = pago > apuesta.monto() ? ResultadoJuego.Tipo.GANA : ResultadoJuego.Tipo.EMPATE;
        resultado = new ResultadoJuego(tipo, pago, "¡Retiraste a tiempo en ×" + formato(centesimas) + "!");
        terminada = true;
    }

    private static String formato(int centesimas) {
        return String.format(Locale.ROOT, "%d.%02d", centesimas / 100, centesimas % 100);
    }

    @Override
    public EstadoJuego getEstado() {
        if (apuesta == null) {
            throw new IllegalStateException("Aún no se ha iniciado ninguna ronda");
        }
        actualizar();
        Map<String, Object> datos = new LinkedHashMap<>();
        datos.put("crecimiento", CRECIMIENTO_MILESIMAS);

        String texto;
        if (!terminada) {
            long tNanos = reloj.getAsLong() - despegueNanos;
            long tMs = Math.floorDiv(tNanos, 1_000_000L); // negativo durante la cuenta atrás
            datos.put("tiempoMs", tMs);
            datos.put("centesimas", centesimasEn(tNanos));
            texto = tMs < 0 ? "El cohete despega en " + (-tMs / 1000.0) + " s"
                    : "En vuelo: ×" + formato(centesimasEn(tNanos));
        } else {
            datos.put("caida", caidaCentesimas); // ya se puede revelar
            if (cobroCentesimas != null) datos.put("cobro", cobroCentesimas);
            texto = resultado.mensaje();
        }
        List<String> acciones = terminada ? List.of() : List.of(RETIRAR, VER);
        return new EstadoJuego(terminada, acciones, texto, datos, terminada ? resultado : null);
    }
}
