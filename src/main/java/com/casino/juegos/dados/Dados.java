package com.casino.juegos.dados;

import com.casino.aleatorio.GeneradorAleatorio;
import com.casino.juegos.Accion;
import com.casino.juegos.EstadoJuego;
import com.casino.juegos.Juego;
import com.casino.modelo.Apuesta;
import com.casino.modelo.ResultadoJuego;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Dados contra la casa: ambos lanzan dos dados y gana el total más alto. */
public class Dados implements Juego {
    public static final String LANZAR = "lanzar";

    private final GeneradorAleatorio generador;

    private Apuesta apuesta;
    private boolean terminada = true;
    private boolean lanzado = false;
    private ResultadoJuego resultado;
    private int jugador1, jugador2, casa1, casa2;

    public Dados(GeneradorAleatorio generador) {
        this.generador = generador;
    }

    @Override
    public String getId() { return "dados"; }

    @Override
    public String getNombre() { return "Dados contra la casa"; }

    @Override
    public void iniciarRonda(Apuesta apuesta) {
        this.apuesta = apuesta;
        this.resultado = null;
        this.terminada = false;
        this.lanzado = false;
    }

    @Override
    public void ejecutarAccion(Accion accion) {
        if (terminada) {
            throw new IllegalStateException("No hay una ronda en curso");
        }
        if (!LANZAR.equals(accion.nombre())) {
            throw new IllegalArgumentException("Acción no válida en dados: " + accion.nombre());
        }
        jugador1 = lanzarDado();
        jugador2 = lanzarDado();
        casa1 = lanzarDado();
        casa2 = lanzarDado();
        lanzado = true;

        int totalJugador = jugador1 + jugador2;
        int totalCasa = casa1 + casa2;
        long monto = apuesta.monto();

        if (totalJugador > totalCasa) {
            resultado = new ResultadoJuego(ResultadoJuego.Tipo.GANA, monto * 2,
                    "¡Ganas! " + totalJugador + " contra " + totalCasa + ".");
        } else if (totalJugador < totalCasa) {
            resultado = new ResultadoJuego(ResultadoJuego.Tipo.PIERDE, 0,
                    "Pierdes. " + totalJugador + " contra " + totalCasa + ".");
        } else {
            resultado = new ResultadoJuego(ResultadoJuego.Tipo.EMPATE, monto,
                    "Empate. Recuperas tu apuesta.");
        }
        terminada = true;
    }

    private int lanzarDado() {
        return generador.siguienteEntero(6) + 1;
    }

    @Override
    public EstadoJuego getEstado() {
        if (apuesta == null) {
            throw new IllegalStateException("Aún no se ha iniciado ninguna ronda");
        }
        Map<String, Object> datos = new LinkedHashMap<>();
        String texto;
        if (lanzado) {
            datos.put("jugador", List.of(jugador1, jugador2));
            datos.put("totalJugador", jugador1 + jugador2);
            datos.put("casa", List.of(casa1, casa2));
            datos.put("totalCasa", casa1 + casa2);
            texto = "Tú: [" + jugador1 + "] [" + jugador2 + "] = " + (jugador1 + jugador2)
                    + "\nCasa: [" + casa1 + "] [" + casa2 + "] = " + (casa1 + casa2);
        } else {
            texto = "Listo para lanzar los dados.";
        }
        List<String> acciones = terminada ? List.of() : List.of(LANZAR);
        return new EstadoJuego(terminada, acciones, texto, datos, terminada ? resultado : null);
    }
}
