package com.casino.juegos.torre;

import com.casino.aleatorio.GeneradorAleatorio;
import com.casino.juegos.Accion;
import com.casino.juegos.EstadoJuego;
import com.casino.juegos.Juego;
import com.casino.modelo.Apuesta;
import com.casino.modelo.ResultadoJuego;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * Torre del dragón. En cada piso hay 3 puertas y detrás de alguna duerme un dragón. Cada piso
 * superado sube el premio; el jugador sigue subiendo o cobra. Si despierta a un dragón, pierde.
 *
 * Acciones: "izquierda", "centro", "derecha" (abrir esa puerta) y "cobrar" (desde el primer piso).
 * La primera puerta acepta el parámetro {"modo":"dificil"}: 2 dragones por piso en vez de 1.
 *
 * Multiplicador tras n pisos = 0,96 / P(superar n pisos), así que el retorno teórico es 96 %
 * se cobre donde se cobre: normal 0,96 × 1,5^n y difícil 0,96 × 3^n.
 */
public class Torre implements Juego {
    public static final String COBRAR = "cobrar";
    public static final List<String> PUERTAS = List.of("izquierda", "centro", "derecha");
    private static final int RETORNO = 96;    // %

    public enum Modo {
        NORMAL(1, 8), DIFICIL(2, 5);

        final int dragones;
        final int pisos;

        Modo(int dragones, int pisos) {
            this.dragones = dragones;
            this.pisos = pisos;
        }

        /** Multiplicador en centésimas (144 = ×1,44) después de superar n pisos. */
        public int centesimas(int n) {
            double veces = Math.pow(PUERTAS.size() / (double) (PUERTAS.size() - dragones), n);
            return (int) Math.floor(RETORNO * veces + 1e-6);
        }

        List<Integer> tabla() {
            List<Integer> t = new ArrayList<>();
            for (int n = 1; n <= pisos; n++) t.add(centesimas(n));
            return t;
        }
    }

    private record Piso(int elegida, List<Integer> dragones) {}

    private final GeneradorAleatorio generador;
    private final List<Piso> historial = new ArrayList<>();
    private Apuesta apuesta;
    private Modo modo = Modo.NORMAL;
    private int superados;
    private boolean terminada = true;
    private ResultadoJuego resultado;

    public Torre(GeneradorAleatorio generador) {
        this.generador = generador;
    }

    @Override
    public String getId() { return "torre"; }

    @Override
    public String getNombre() { return "Torre del dragón"; }

    @Override
    public void iniciarRonda(Apuesta apuesta) {
        this.apuesta = apuesta;
        this.modo = Modo.NORMAL;
        this.historial.clear();
        this.superados = 0;
        this.resultado = null;
        this.terminada = false;
    }

    @Override
    public void ejecutarAccion(Accion accion) {
        if (terminada) {
            throw new IllegalStateException("No hay una ronda en curso");
        }
        if (COBRAR.equals(accion.nombre())) {
            if (superados == 0) throw new IllegalStateException("Abre al menos una puerta antes de cobrar.");
            cobrar("Bajas de la torre con ×" + formato(modo.centesimas(superados)) + ".");
            return;
        }
        int puerta = PUERTAS.indexOf(accion.nombre());
        if (puerta < 0) {
            throw new IllegalArgumentException("Acción no válida en la torre: " + accion.nombre());
        }
        if (historial.isEmpty()) modo = leerModo(accion.parametros().get("modo"));

        List<Integer> dragones = colocarDragones();
        historial.add(new Piso(puerta, dragones));
        if (dragones.contains(puerta)) {
            resultado = new ResultadoJuego(ResultadoJuego.Tipo.PIERDE, 0,
                    "¡Despertaste al dragón en el piso " + historial.size() + "! Perdiste tu apuesta.");
            terminada = true;
            return;
        }
        superados++;
        if (superados == modo.pisos) {
            cobrar("¡Llegaste a la cima! Cobras ×" + formato(modo.centesimas(superados)) + ".");
        }
    }

    private static Modo leerModo(Object valor) {
        if (valor == null || "normal".equals(valor)) return Modo.NORMAL;
        if ("dificil".equals(valor)) return Modo.DIFICIL;
        throw new IllegalArgumentException("El modo debe ser normal o dificil.");
    }

    /** Con 2 dragones se sortea la única puerta libre; con 1, dónde está el dragón. */
    private List<Integer> colocarDragones() {
        int n = generador.siguienteEntero(PUERTAS.size());
        if (modo.dragones == 1) return List.of(n);
        List<Integer> d = new ArrayList<>();
        for (int i = 0; i < PUERTAS.size(); i++) if (i != n) d.add(i);
        return d;
    }

    private void cobrar(String mensaje) {
        resultado = new ResultadoJuego(ResultadoJuego.Tipo.GANA, premio(superados), mensaje);
        terminada = true;
    }

    private long premio(int pisos) {
        return apuesta.monto() * modo.centesimas(pisos) / 100;
    }

    private static String formato(int centesimas) {
        return String.format(Locale.ROOT, "%d.%02d", centesimas / 100, centesimas % 100);
    }

    @Override
    public EstadoJuego getEstado() {
        if (apuesta == null) {
            throw new IllegalStateException("Aún no se ha iniciado ninguna ronda");
        }
        List<Map<String, Object>> pisos = new ArrayList<>();
        for (Piso p : historial) pisos.add(Map.of("elegida", p.elegida(), "dragones", p.dragones()));
        Map<String, Object> datos = new LinkedHashMap<>();
        datos.put("modo", modo == Modo.DIFICIL ? "dificil" : "normal");
        datos.put("superados", superados);
        datos.put("historial", pisos);
        datos.put("tablas", Map.of("normal", Modo.NORMAL.tabla(), "dificil", Modo.DIFICIL.tabla()));
        datos.put("premio", superados > 0 ? premio(superados) : 0L);

        List<String> acciones = new ArrayList<>();
        if (!terminada) {
            acciones.addAll(PUERTAS);
            if (superados > 0) acciones.add(COBRAR);
        }
        String texto = terminada ? resultado.mensaje()
                : "Piso " + (superados + 1) + " de " + modo.pisos + ". Elige una puerta"
                + (superados > 0 ? " o cobra ×" + formato(modo.centesimas(superados)) : "") + ".";
        return new EstadoJuego(terminada, acciones, texto, datos, terminada ? resultado : null);
    }
}
