package com.casino.progreso;

import com.casino.eventos.EventoRonda;
import com.casino.eventos.ObservadorRondas;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Últimas rondas de cada jugador, en memoria. Cuando llegue la base de datos, se cambia solo
 * esta clase (o se hace otra que implemente ObservadorRondas) y el resto no se entera.
 */
public class HistorialRondas implements ObservadorRondas {
    private static final int MAXIMO_POR_JUGADOR = 200;

    private final Map<String, Deque<EventoRonda>> porJugador = new ConcurrentHashMap<>();

    @Override
    public void alTerminarRonda(EventoRonda evento) {
        Deque<EventoRonda> cola = porJugador.computeIfAbsent(evento.jugadorId(), id -> new ArrayDeque<>());
        synchronized (cola) {
            cola.addFirst(evento);
            while (cola.size() > MAXIMO_POR_JUGADOR) cola.removeLast();
        }
    }

    /** Las {@code cuantas} rondas más recientes, la última primero. */
    public List<EventoRonda> ultimas(String jugadorId, int cuantas) {
        Deque<EventoRonda> cola = porJugador.get(jugadorId);
        if (cola == null) return List.of();
        synchronized (cola) {
            List<EventoRonda> lista = new ArrayList<>();
            for (EventoRonda e : cola) {
                if (lista.size() >= cuantas) break;
                lista.add(e);
            }
            return lista;
        }
    }
}
