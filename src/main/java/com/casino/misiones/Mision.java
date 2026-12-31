package com.casino.misiones;

import com.casino.eventos.EventoRonda;

/**
 * Un reto del día. juego vacío = vale cualquier mesa.
 * Para añadir uno basta una línea en MisionesService.CATALOGO.
 */
public record Mision(String id, String texto, String juego, Tipo tipo, long objetivo, long premio) {

    public enum Tipo {
        JUGAR,          // rondas terminadas
        GANAR,          // rondas con ganancia
        SEGUIDAS,       // victorias seguidas (perder vuelve a cero)
        MULTIPLICAR,    // cobrar de una vez objetivo × lo apostado
        SUMAR,          // chelines ganados de más, sumando rondas
        MESAS           // mesas distintas
    }

    /** Lo que hay que alcanzar en la barra: las de multiplicar se logran de una vez. */
    public long meta() {
        return tipo == Tipo.MULTIPLICAR ? 1 : objetivo;
    }

    boolean cuenta(EventoRonda e) {
        return juego.isEmpty() || juego.equals(e.juegoId());
    }
}
