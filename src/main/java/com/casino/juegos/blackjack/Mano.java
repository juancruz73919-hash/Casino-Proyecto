package com.casino.juegos.blackjack;

import com.casino.cartas.Carta;
import com.casino.cartas.Valor;

import java.util.ArrayList;
import java.util.List;

/** Mano de blackjack: aquí vive la regla de cuánto vale cada carta. */
class Mano {
    private final List<Carta> cartas = new ArrayList<>();

    static int puntos(Carta carta) {
        return switch (carta.valor()) {
            case DOS -> 2;
            case TRES -> 3;
            case CUATRO -> 4;
            case CINCO -> 5;
            case SEIS -> 6;
            case SIETE -> 7;
            case OCHO -> 8;
            case NUEVE -> 9;
            case DIEZ, J, Q, K -> 10;
            case AS -> 11;
        };
    }

    void agregar(Carta carta) {
        cartas.add(carta);
    }

    List<Carta> getCartas() {
        return List.copyOf(cartas);
    }

    int calcularValor() {
        int total = 0;
        int ases = 0;
        for (Carta c : cartas) {
            total += puntos(c);
            if (c.valor() == Valor.AS) ases++;
        }
        // Cada As pasa de 11 a 1 si hace falta para no pasarse de 21
        while (total > 21 && ases > 0) {
            total -= 10;
            ases--;
        }
        return total;
    }

    boolean esBlackjack() {
        return cartas.size() == 2 && calcularValor() == 21;
    }

    boolean sePaso() {
        return calcularValor() > 21;
    }

    void limpiar() {
        cartas.clear();
    }

    @Override
    public String toString() {
        return cartas + " (" + calcularValor() + ")";
    }
}
