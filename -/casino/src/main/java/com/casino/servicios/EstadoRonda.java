package com.casino.servicios;

import com.casino.juegos.EstadoJuego;

/** Lo que recibe quien juega después de cada paso: id de la ronda, saldo actual y estado del juego. */
public record EstadoRonda(String rondaId, long saldo, EstadoJuego estado) {
}
