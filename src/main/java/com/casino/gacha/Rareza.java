package com.casino.gacha;

/**
 * Rareza de una carta del gacha.
 * peso: de cada 100 tiradas, cuántas dan esta rareza (deben sumar 100).
 * devolucion: chelines que recuperas si te sale una carta que ya tenías.
 */
public enum Rareza {
    R(80, 60),
    SR(17, 300),
    SSR(3, 1_500);

    private final int peso;
    private final long devolucion;

    Rareza(int peso, long devolucion) {
        this.peso = peso;
        this.devolucion = devolucion;
    }

    public int peso() { return peso; }

    public long devolucion() { return devolucion; }
}
