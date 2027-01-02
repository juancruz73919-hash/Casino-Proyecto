package com.casino.jefes;

import java.util.Arrays;

/** Lo que forman tus cinco dados. Un golpe hace la base de la combinación más la suma de los dados. */
public enum Combinacion {
    NADA("Dado alto", 0),
    PAR("Par", 8),
    DOBLE_PAR("Doble par", 16),
    ESCALERA_CORTA("Escalera corta", 18),
    TRIO("Trío", 24),
    FULL("Full", 34),
    ESCALERA("Escalera", 42),
    POKER("Póker", 48),
    QUINTILLA("Quintilla", 85);

    private final String nombre;
    private final int base;

    Combinacion(String nombre, int base) {
        this.nombre = nombre;
        this.base = base;
    }

    public String nombre() { return nombre; }

    public int base() { return base; }

    public boolean esEscalera() { return this == ESCALERA || this == ESCALERA_CORTA; }

    public boolean esDePares() { return this == PAR || this == DOBLE_PAR; }

    public static Combinacion de(int[] dados) {
        int[] veces = new int[7];
        for (int d : dados) veces[d]++;
        int[] grupos = Arrays.copyOfRange(veces, 1, 7);
        Arrays.sort(grupos);
        int mayor = grupos[5], segundo = grupos[4], seguidos = 0, racha = 0;
        for (int n = 1; n <= 6; n++) {
            racha = veces[n] > 0 ? racha + 1 : 0;
            seguidos = Math.max(seguidos, racha);
        }
        if (mayor == 5) return QUINTILLA;
        if (mayor == 4) return POKER;
        if (seguidos == 5) return ESCALERA;
        if (mayor == 3 && segundo == 2) return FULL;
        if (mayor == 3) return TRIO;
        if (seguidos == 4) return ESCALERA_CORTA;
        if (segundo == 2) return DOBLE_PAR;
        return mayor == 2 ? PAR : NADA;
    }
}
