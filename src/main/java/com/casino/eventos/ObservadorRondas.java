package com.casino.eventos;

/** Algo que quiere enterarse cada vez que termina una ronda (estadísticas, XP, misiones...). */
@FunctionalInterface
public interface ObservadorRondas {
    void alTerminarRonda(EventoRonda evento);
}
