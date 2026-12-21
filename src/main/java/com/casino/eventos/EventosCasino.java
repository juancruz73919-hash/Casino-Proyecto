package com.casino.eventos;

import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;

/**
 * Punto de enganche entre el núcleo (ApuestaService) y las funciones nuevas.
 * El núcleo solo llama a publicar(); quien quiera reaccionar se registra con registrar().
 * Un observador que falle NUNCA debe romper el pago de una ronda, por eso se aísla cada uno.
 */
public class EventosCasino {
    private final List<ObservadorRondas> observadores = new CopyOnWriteArrayList<>();

    public void registrar(ObservadorRondas observador) {
        observadores.add(observador);
    }

    public void publicar(EventoRonda evento) {
        for (ObservadorRondas o : observadores) {
            try {
                o.alTerminarRonda(evento);
            } catch (RuntimeException e) {
                System.err.println("[eventos] " + o.getClass().getSimpleName() + " falló: " + e);
            }
        }
    }
}
