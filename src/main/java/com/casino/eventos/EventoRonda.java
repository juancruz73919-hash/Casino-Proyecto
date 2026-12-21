package com.casino.eventos;

import com.casino.modelo.ResultadoJuego;

import java.time.Instant;

/**
 * Lo que ocurrió al terminar una ronda. Es la ÚNICA información que necesitan las funciones
 * futuras (experiencia y niveles, misiones, logros, estadísticas, historial, bonos...), así que
 * se quedan fuera de los juegos: un juego nuevo las recibe gratis.
 *
 * Se construye con números simples a propósito: quien la crea (ApuestaService) ya sabe cómo leer
 * su Apuesta y su ResultadoJuego, y esta clase no depende de sus métodos.
 */
public record EventoRonda(
        String jugadorId,
        String juegoId,
        long apostado,
        long pagado,
        ResultadoJuego.Tipo resultado,
        Instant momento) {

    public static EventoRonda de(String jugadorId, String juegoId, long apostado, long pagado,
                                 ResultadoJuego.Tipo resultado) {
        return new EventoRonda(jugadorId, juegoId, apostado, pagado, resultado, Instant.now());
    }

    /** Ganancia neta: positiva si ganó fichas, negativa si perdió. */
    public long ganancia() {
        return pagado - apostado;
    }
}
