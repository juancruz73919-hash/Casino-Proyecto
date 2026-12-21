package com.casino.progreso;

import com.casino.eventos.EventoRonda;
import com.casino.eventos.ObservadorRondas;

import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Contadores por jugador, en memoria. Es la base sobre la que se construirán la experiencia,
 * los niveles, los logros y las misiones ("gana 3 seguidas", "juega 5 veces el cohete"...).
 */
public class RegistroEstadisticas implements ObservadorRondas {

    private static final class Contadores {
        long rondas, ganadas, perdidas, empates, apostado, pagado;
        int rachaActual, mejorRacha;
        final Map<String, Long> porJuego = new HashMap<>();
    }

    private final Map<String, Contadores> porJugador = new ConcurrentHashMap<>();

    @Override
    public void alTerminarRonda(EventoRonda e) {
        Contadores c = porJugador.computeIfAbsent(e.jugadorId(), id -> new Contadores());
        synchronized (c) {
            c.rondas++;
            c.apostado += e.apostado();
            c.pagado += e.pagado();
            c.porJuego.merge(e.juegoId(), 1L, Long::sum);
            switch (e.resultado()) {
                case GANA -> {
                    c.ganadas++;
                    c.rachaActual++;
                    c.mejorRacha = Math.max(c.mejorRacha, c.rachaActual);
                }
                case PIERDE -> {
                    c.perdidas++;
                    c.rachaActual = 0;
                }
                case EMPATE -> c.empates++;
            }
        }
    }

    public ResumenEstadisticas resumen(String jugadorId) {
        Contadores c = porJugador.get(jugadorId);
        if (c == null) {
            return new ResumenEstadisticas(0, 0, 0, 0, 0, 0, 0, 0, null, Map.of());
        }
        synchronized (c) {
            String favorito = null;
            long max = 0;
            for (Map.Entry<String, Long> entrada : c.porJuego.entrySet()) {
                if (entrada.getValue() > max) {
                    max = entrada.getValue();
                    favorito = entrada.getKey();
                }
            }
            return new ResumenEstadisticas(c.rondas, c.ganadas, c.perdidas, c.empates, c.apostado, c.pagado,
                    c.rachaActual, c.mejorRacha, favorito, Map.copyOf(c.porJuego));
        }
    }
}
