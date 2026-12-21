package com.casino.progreso;

import java.util.Map;

/** Foto de las estadísticas de un jugador (se puede enviar tal cual por la API). */
public record ResumenEstadisticas(
        long rondas,
        long ganadas,
        long perdidas,
        long empates,
        long apostado,
        long pagado,
        int rachaActual,        // victorias seguidas (un empate no la rompe)
        int mejorRacha,
        String juegoFavorito,   // el de más rondas jugadas, o null si aún no jugó
        Map<String, Long> rondasPorJuego) {

    public long gananciaNeta() {
        return pagado - apostado;
    }
}
