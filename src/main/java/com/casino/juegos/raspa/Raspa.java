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
 * Raspa y gana. Hay tres cartones y el que compras lo decide lo que pagas (la apuesta):
 *
 *   Bronce  desde 20   ·  Plata  desde 100   ·  Oro  desde 500
 *
 * Cuanto más caro el cartón, mayores los premios (y mejor retorno), pero siempre existe la
 * posibilidad de que no salga nada. El premio es un multiplicador de lo pagado.
 * Cada cartón tiene 6 casillas; ganas si aparecen TRES iguales. Una sola acción: "raspar".
 *
 * Probabilidades en diezmilésimas (de 10 000 cartones, cuántos dan cada premio); lo que falta
 * hasta 10 000 es "no sale nada". Retornos teóricos: Bronce 90%, Plata 93%, Oro 96%.
 * Si cambias los precios, cámbialos también en RASPA_NIVELES de app.js.
 */
public class Raspa implements Juego {
    public static final String RASPAR = "raspar";

    private static final int TOTAL = 10_000;
    private static final int CASILLAS = 6;

    private record Nivel(String id, String nombre, long precio, int[] multiplicadores, int[] pesos) {}

    private static final Nivel BRONCE = new Nivel("bronce", "Bronce", 20,
            new int[]{1, 2, 3, 5, 10},
            new int[]{2200, 1100, 700, 400, 50});
    private static final Nivel PLATA = new Nivel("plata", "Plata", 100,
            new int[]{1, 2, 5, 10, 25},
            new int[]{1900, 1200, 500, 200, 20});
    private static final Nivel ORO = new Nivel("oro", "Oro", 500,
            new int[]{1, 2, 5, 10, 50, 100},
            new int[]{1050, 800, 450, 220, 40, 5});

    private static final Nivel[] NIVELES = {BRONCE, PLATA, ORO};

    private final GeneradorAleatorio generador;

    private Apuesta apuesta;
    private Nivel nivel;
    private boolean terminada = true;
    private ResultadoJuego resultado;
    private List<Integer> casillas; // null hasta que se raspa
    private Integer premio;         // multiplicador ganador, null si no hay premio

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
        this.premio = null;
        this.terminada = false;
    }

    /** El cartón más caro que alcanza con lo pagado (si pagas menos que el Bronce, recibes un Bronce). */
    private static Nivel nivelPara(long monto) {
        for (int i = NIVELES.length - 1; i >= 0; i--) {
            if (monto >= NIVELES[i].precio()) return NIVELES[i];
        }
        return BRONCE;
    }

    @Override
    public void ejecutarAccion(Accion accion) {
        if (terminada) {
            throw new IllegalStateException("No hay una ronda en curso");
        }
        if (!RASPAR.equals(accion.nombre())) {
            throw new IllegalArgumentException("Acción no válida en el raspa y gana: " + accion.nombre());
        }
        premio = sortearPremio();
        casillas = generarCasillas(premio);

        long monto = apuesta.monto();
        if (premio == null) {
            resultado = new ResultadoJuego(ResultadoJuego.Tipo.PIERDE, 0, "Sin premio. ¡Sigue intentando!");
        } else if (premio == 1) {
            resultado = new ResultadoJuego(ResultadoJuego.Tipo.EMPATE, monto, "Tres ×1: recuperas lo que pagaste.");
        } else {
            resultado = new ResultadoJuego(ResultadoJuego.Tipo.GANA, monto * premio,
                    "¡Tres ×" + premio + "! Ganas " + premio + " veces lo que pagaste.");
        }
        terminada = true;
    }

    private Integer sortearPremio() {
        int tirada = generador.siguienteEntero(TOTAL);
        int acumulado = 0;
        for (int i = 0; i < nivel.multiplicadores().length; i++) {
            acumulado += nivel.pesos()[i];
            if (tirada < acumulado) return nivel.multiplicadores()[i];
        }
        return null; // no sale nada
    }

    /**
     * Rellena las 6 casillas. Con premio: tres casillas con ese valor y el resto sin formar otro
     * trío. Sin premio: ningún valor aparece más de dos veces (quedan pares, para dar emoción).
     */
    private List<Integer> generarCasillas(Integer ganador) {
        int[] valores = nivel.multiplicadores();
        int[] usos = new int[valores.length];
        List<Integer> lista = new ArrayList<>();
        if (ganador != null) {
            for (int i = 0; i < valores.length; i++) {
                if (valores[i] == ganador) usos[i] = 3;
            }
            for (int k = 0; k < 3; k++) lista.add(ganador);
        }
        while (lista.size() < CASILLAS) {
            int i = generador.siguienteEntero(valores.length);
            if (usos[i] >= 2) continue; // el valor ganador (usos = 3) tampoco se repite
            usos[i]++;
            lista.add(valores[i]);
        }
        for (int i = lista.size() - 1; i > 0; i--) { // Fisher-Yates
            int j = generador.siguienteEntero(i + 1);
            Integer tmp = lista.get(i);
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
        String texto = "Cartón " + nivel.nombre() + ": listo para raspar.";
        if (casillas != null) {
            datos.put("casillas", casillas);
            if (premio != null) datos.put("premio", premio);
            texto = resultado.mensaje();
        }
        List<String> acciones = terminada ? List.of() : List.of(RASPAR);
        return new EstadoJuego(terminada, acciones, texto, datos, terminada ? resultado : null);
    }
}