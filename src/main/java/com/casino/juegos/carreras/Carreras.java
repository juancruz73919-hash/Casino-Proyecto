package com.casino.juegos.carreras;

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
 * Carrera de 4 caballos (rojo, azul, verde, morado). La única decisión del jugador es el color:
 * cada color es una acción ("rojo", "azul"...). La carrera se simula entera en el servidor y se
 * guarda paso a paso en datos.pasos para que el frontend la anime.
 * Los cuatro caballos tienen la misma probabilidad (25%). Si aciertas recibes PAGO_ACIERTO % de lo
 * apostado (380 = ×3,8), así que el retorno teórico es 95%.
 */
public class Carreras implements Juego {
    public static final List<String> CABALLOS = List.of("rojo", "azul", "verde", "morado");

    private static final int META = 20;          // posición que hay que alcanzar
    private static final int PAGO_ACIERTO = 380; // % de lo apostado que recibes al acertar
    private static final int MAX_PASOS = 1000;   // seguro contra carreras infinitas

    private final GeneradorAleatorio generador;

    private Apuesta apuesta;
    private boolean terminada = true;
    private ResultadoJuego resultado;
    private String elegido;
    private int ganador = -1;
    private List<List<Integer>> pasos; // pasos.get(t).get(i) = posición del caballo i en el instante t

    public Carreras(GeneradorAleatorio generador) {
        this.generador = generador;
    }

    @Override
    public String getId() { return "carreras"; }

    @Override
    public String getNombre() { return "Carrera de caballos"; }

    @Override
    public void iniciarRonda(Apuesta apuesta) {
        this.apuesta = apuesta;
        this.resultado = null;
        this.elegido = null;
        this.ganador = -1;
        this.pasos = null;
        this.terminada = false;
    }

    @Override
    public void ejecutarAccion(Accion accion) {
        if (terminada) {
            throw new IllegalStateException("No hay una ronda en curso");
        }
        if (!CABALLOS.contains(accion.nombre())) {
            throw new IllegalArgumentException("Caballo no válido: " + accion.nombre());
        }
        elegido = accion.nombre();
        simularCarrera();

        String nombreGanador = CABALLOS.get(ganador);
        if (nombreGanador.equals(elegido)) {
            resultado = new ResultadoJuego(ResultadoJuego.Tipo.GANA, apuesta.monto() * PAGO_ACIERTO / 100,
                    "¡Ganó el caballo " + nombreGanador + "! Cobras ×3,8.");
        } else {
            resultado = new ResultadoJuego(ResultadoJuego.Tipo.PIERDE, 0,
                    "Ganó el caballo " + nombreGanador + ". Elegiste el " + elegido + ".");
        }
        terminada = true;
    }

    /** Cada instante, cada caballo avanza 0, 1 o 2 casillas. Gana el primero en llegar a META. */
    private void simularCarrera() {
        int[] pos = new int[CABALLOS.size()];
        pasos = new ArrayList<>();
        ganador = -1;

        for (int t = 0; t < MAX_PASOS && ganador < 0; t++) {
            for (int i = 0; i < pos.length; i++) {
                pos[i] += generador.siguienteEntero(3);
            }
            int max = 0;
            for (int p : pos) max = Math.max(max, p);

            if (max >= META) {
                List<Integer> lideres = new ArrayList<>();
                for (int i = 0; i < pos.length; i++) {
                    if (pos[i] == max) lideres.add(i);
                }
                ganador = lideres.get(generador.siguienteEntero(lideres.size()));
                if (lideres.size() > 1) {
                    pos[ganador]++; // desempate al azar: que se vea una llegada ajustada, sin empate
                }
            }
            pasos.add(copiar(pos));
        }
        if (ganador < 0) { // imposible en la práctica; por seguridad
            ganador = generador.siguienteEntero(CABALLOS.size());
        }
    }

    private static List<Integer> copiar(int[] pos) {
        List<Integer> lista = new ArrayList<>();
        for (int p : pos) lista.add(p);
        return lista;
    }

    @Override
    public EstadoJuego getEstado() {
        if (apuesta == null) {
            throw new IllegalStateException("Aún no se ha iniciado ninguna ronda");
        }
        Map<String, Object> datos = new LinkedHashMap<>();
        datos.put("caballos", CABALLOS);
        datos.put("meta", META);

        String texto;
        if (pasos != null) {
            datos.put("pasos", pasos);
            datos.put("elegido", elegido);
            datos.put("ganador", CABALLOS.get(ganador));
            texto = "Ganó el caballo " + CABALLOS.get(ganador) + ". Elegiste: " + elegido + ".";
        } else {
            texto = "Elige el color de tu caballo: " + String.join(", ", CABALLOS) + ".";
        }
        List<String> acciones = terminada ? List.of() : CABALLOS;
        return new EstadoJuego(terminada, acciones, texto, datos, terminada ? resultado : null);
    }
}
