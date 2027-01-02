package com.casino.apoyo;

import com.casino.aleatorio.GeneradorAleatorio;

import java.util.Random;

/** Azar controlado para las pruebas: siempre da lo mismo, así un fallo se puede repetir. */
public final class Azar {
    private Azar() {}

    /** Devuelve estos números en orden y luego sigue con ceros. */
    public static GeneradorAleatorio fijo(int... numeros) {
        int[] i = {0};
        return limite -> i[0] < numeros.length ? numeros[i[0]++] % limite : 0;
    }

    /** Estos números en orden y después, azar con semilla. */
    public static GeneradorAleatorio fijoYLuego(Random resto, int... numeros) {
        int[] i = {0};
        return limite -> i[0] < numeros.length ? numeros[i[0]++] : resto.nextInt(limite);
    }

    public static GeneradorAleatorio semilla(long semilla) {
        Random r = new Random(semilla);
        return r::nextInt;
    }
}
