package com.casino.modelo;

import com.casino.config.ConfiguracionCasino;

/** Quién apuesta y cuánto. Se valida al crearla. */
public record Apuesta(Jugador jugador, long monto) {
    public Apuesta {
        if (jugador == null) {
            throw new IllegalArgumentException("Falta el jugador");
        }
        if (monto < ConfiguracionCasino.APUESTA_MINIMA || monto > ConfiguracionCasino.APUESTA_MAXIMA) {
            throw new IllegalArgumentException("La apuesta debe estar entre "
                    + ConfiguracionCasino.APUESTA_MINIMA + " y " + ConfiguracionCasino.APUESTA_MAXIMA);
        }
    }
}
