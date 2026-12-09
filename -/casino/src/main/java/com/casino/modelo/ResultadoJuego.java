package com.casino.modelo;

/**
 * Lo que devuelve un juego al terminar una ronda.
 * montoPago es el TOTAL que vuelve al jugador, apuesta incluida:
 * pierde = 0, empate = lo apostado, gana 1:1 = el doble.
 */
public record ResultadoJuego(Tipo tipo, long montoPago, String mensaje) {
    public enum Tipo { GANA, PIERDE, EMPATE }
}
