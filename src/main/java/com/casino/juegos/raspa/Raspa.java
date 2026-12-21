package com.casino.juegos.raspa;

import com.casino.aleatorio.GeneradorAleatorio;
import com.casino.juegos.Accion;
import com.casino.juegos.EstadoJuego;
import com.casino.juegos.Juego;
import com.casino.modelo.Apuesta;
import com.casino.modelo.ResultadoJuego;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Raspa y gana. Tres cartones: Papel, Plata y Oro. Cada uno cuesta PASO_PRECIO más que el anterior
 * (500, 1000 y 1500 con los valores actuales) y el que recibes lo decide lo que pagas.
 *
 * El cartón tiene 9 casillas con figuras. Si juntas TRES FIGURAS IGUALES ganas el premio de esa figura
 * (un multiplicador de lo que pagaste); si no, pierdes todo lo pagado. Cuanto más caro el cartón,
 * mayores los premios y mejor el retorno. Una sola acción: "raspar".
 *
 * El resultado lo decide el servidor al pedir el cartón; el frontend solo deja que el jugador
 * lo vaya descubriendo con el mouse. Retornos teóricos: Papel 90%, Plata 93%, Oro 96%.
 *
 * Si cambias los precios, cámbialos también en RASPA_NIVELES de app.js.
 */
public class Raspa implements Juego {
    public static final String RASPAR = "raspar";

    private static final long PRECIO_BASE = 500;
    private static final long PASO_PRECIO = 500;
    private static final int TOTAL = 10_000;
    private static final int CASILLAS = 9;

    /** De menos a más valiosa. Los premios y pesos de cada Nivel van en este mismo orden. */
    private enum Figura {
        TREBOL("tréboles"), CORAZON("corazones"), DIAMANTE("diamantes"),
        ESTRELLA("estrellas"), CORONA("coronas"), SIETE("sietes");

        final String plural;

        Figura(String plural) { this.plural = plural; }
    }

    /**
     * multiplicadores[i] es lo que paga un trío de Figura.values()[i];
     * pesos[i] es cuántos cartones de cada 10 000 dan ese premio (el resto no da nada).
     */
    private record Nivel(String id, String nombre, long precio, int[] multiplicadores, int[] pesos) {}

    private static final Nivel PAPEL = new Nivel("papel", "Papel", PRECIO_BASE,
            new int[]{2, 3, 5, 10, 25, 50},
            new int[]{1500, 800, 450, 120, 4, 1});
    private static final Nivel PLATA = new Nivel("plata", "Plata", PRECIO_BASE + PASO_PRECIO,
            new int[]{2, 3, 5, 10, 50, 100},
            new int[]{1400, 700, 400, 100, 12, 8});
    private static final Nivel ORO = new Nivel("oro", "Oro", PRECIO_BASE + 2 * PASO_PRECIO,
            new int[]{2, 3, 5, 10, 100, 250},
            new int[]{1325, 650, 380, 110, 10, 4});

    private static final Nivel[] NIVELES = {PAPEL, PLATA, ORO};

    private final GeneradorAleatorio generador;

    private Apuesta apuesta;
    private Nivel nivel;
    private boolean terminada = true;
    private ResultadoJuego resultado;
    private List<Figura> casillas; // null hasta que se pide el cartón
    private Figura premiada;       // figura del trío ganador, null si no hay premio

    public Raspa(GeneradorAleatorio generador) {
        this.generador = generador;
    }

    @Override
    public String getId() { return "raspa"; }

    @Override
    public String getNombre() { return "Raspa y gana"; }

    @Override
    public void iniciarRonda(Apuesta apuesta) {
        this.apuesta = apuesta;
        this.nivel = nivelPara(apuesta.monto());
        this.resultado = null;
        this.casillas = null;
        this.premiada = null;
        this.terminada = false;
    }

    /** El cartón más caro que alcanza con lo pagado (si pagas menos que el Papel, recibes un Papel). */
    private static Nivel nivelPara(long monto) {
        for (int i = NIVELES.length - 1; i >= 0; i--) {
            if (monto >= NIVELES[i].precio()) return NIVELES[i];
        }
        return PAPEL;
    }

    @Override
    public void ejecutarAccion(Accion accion) {
        if (terminada) {
            throw new IllegalStateException("No hay una ronda en curso");
        }
        if (!RASPAR.equals(accion.nombre())) {
            throw new IllegalArgumentException("Acción no válida en el raspa y gana: " + accion.nombre());
        }
        premiada = sortearFigura();
        casillas = generarCasillas(premiada);

        if (premiada == null) {
            resultado = new ResultadoJuego(ResultadoJuego.Tipo.PIERDE, 0,
                    "Sin premio: no hay tres figuras iguales. Pierdes lo que pagaste.");
        } else {
            int multiplicador = multiplicadorDe(premiada);
            resultado = new ResultadoJuego(ResultadoJuego.Tipo.GANA, apuesta.monto() * multiplicador,
                    "¡Tres " + premiada.plural + "! Ganas ×" + multiplicador + " lo que pagaste.");
        }
        terminada = true;
    }

    private int multiplicadorDe(Figura figura) {
        return nivel.multiplicadores()[figura.ordinal()];
    }

    /** La figura del trío ganador, o null si el cartón no tiene premio. */
    private Figura sortearFigura() {
        int tirada = generador.siguienteEntero(TOTAL);
        int acumulado = 0;
        Figura[] figuras = Figura.values();
        for (int i = 0; i < figuras.length; i++) {
            acumulado += nivel.pesos()[i];
            if (tirada < acumulado) return figuras[i];
        }
        return null;
    }

    /**
     * Rellena las 9 casillas. Con premio: tres de la figura ganadora y el resto sin formar otro trío.
     * Sin premio: ninguna figura aparece más de dos veces (quedan pares, para dar emoción).
     */
    private List<Figura> generarCasillas(Figura ganadora) {
        Figura[] figuras = Figura.values();
        int[] usos = new int[figuras.length];
        List<Figura> lista = new ArrayList<>();
        if (ganadora != null) {
            usos[ganadora.ordinal()] = 3;
            for (int k = 0; k < 3; k++) lista.add(ganadora);
        }
        while (lista.size() < CASILLAS) {
            int i = generador.siguienteEntero(figuras.length);
            if (usos[i] >= 2) continue; // la ganadora (usos = 3) tampoco se repite
            usos[i]++;
            lista.add(figuras[i]);
        }
        for (int i = lista.size() - 1; i > 0; i--) { // Fisher-Yates
            int j = generador.siguienteEntero(i + 1);
            Figura tmp = lista.get(i);
            lista.set(i, lista.get(j));
            lista.set(j, tmp);
        }
        return lista;
    }

    @Override
    public EstadoJuego getEstado() {
        if (apuesta == null) {
            throw new IllegalStateException("Aún no se ha iniciado ninguna ronda");
        }
        Map<String, Object> datos = new LinkedHashMap<>();
        datos.put("nivel", nivel.id());
        datos.put("nombreNivel", nivel.nombre());
        datos.put("precio", nivel.precio());

        List<Map<String, Object>> premios = new ArrayList<>();
        for (Figura f : Figura.values()) {
            Map<String, Object> fila = new LinkedHashMap<>();
            fila.put("figura", f.name());
            fila.put("multiplicador", multiplicadorDe(f));
            premios.add(fila);
        }
        datos.put("premios", premios);

        String texto = "Cartón " + nivel.nombre() + ": listo para raspar.";
        if (casillas != null) {
            List<String> nombres = new ArrayList<>();
            for (Figura f : casillas) nombres.add(f.name());
            datos.put("casillas", nombres);
            if (premiada != null) {
                datos.put("premio", premiada.name());
                datos.put("multiplicador", multiplicadorDe(premiada));
            }
            texto = resultado.mensaje();
        }
        List<String> acciones = terminada ? List.of() : List.of(RASPAR);
        return new EstadoJuego(terminada, acciones, texto, datos, terminada ? resultado : null);
    }
}
