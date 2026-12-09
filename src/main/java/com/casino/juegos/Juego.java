package com.casino.juegos;

import com.casino.modelo.Apuesta;

/**
 * Contrato que cumple cualquier juego. Un objeto Juego representa UNA ronda de UN jugador
 * (el registro crea uno nuevo por cada ronda). Los juegos nunca tocan la billetera.
 */
public interface Juego {
    String getId();       // identificador estable, ej. "blackjack" (lo usará el frontend)
    String getNombre();   // nombre para mostrar

    void iniciarRonda(Apuesta apuesta);

    void ejecutarAccion(Accion accion);

    EstadoJuego getEstado();
}
