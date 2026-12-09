package com.casino.servicios;

import com.casino.juegos.Juego;
import com.casino.modelo.Apuesta;
import com.casino.modelo.Jugador;

/** Una ronda en curso: de quién es, qué juego es y cuánto se apostó. */
class Ronda {
    private final String id;
    private final Jugador jugador;
    private final Juego juego;
    private final Apuesta apuesta;
    private boolean liquidada = false;

    Ronda(String id, Jugador jugador, Juego juego, Apuesta apuesta) {
        this.id = id;
        this.jugador = jugador;
        this.juego = juego;
        this.apuesta = apuesta;
    }

    String getId() { return id; }
    Jugador getJugador() { return jugador; }
    Juego getJuego() { return juego; }
    Apuesta getApuesta() { return apuesta; }
    boolean isLiquidada() { return liquidada; }
    void marcarLiquidada() { liquidada = true; }
}
