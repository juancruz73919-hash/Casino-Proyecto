package com.casino.cartas;

import com.casino.aleatorio.GeneradorAleatorio;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

public final class Baraja {
    private final List<Carta> cartas = new ArrayList<>();
    private final GeneradorAleatorio generador;

    public Baraja(GeneradorAleatorio generador) {
        this.generador = generador;
        reiniciar();
    }

    public void reiniciar() {
        cartas.clear();
        for (Palo palo : Palo.values()) {
            for (Valor valor : Valor.values()) {
                cartas.add(new Carta(palo, valor));
            }
        }
        barajar();
    }

    private void barajar() {
        // Fisher-Yates
        for (int i = cartas.size() - 1; i > 0; i--) {
            int j = generador.siguienteEntero(i + 1);
            Collections.swap(cartas, i, j);
        }
    }

    public Carta sacarCarta() {
        return cartas.remove(cartas.size() - 1);
    }

    public int cartasRestantes() {
        return cartas.size();
    }
}
