package com.casino.recompensas;

/** Reglas de niveles: cuánta experiencia pide cada uno, su título y la apuesta máxima que permite. */
public final class Niveles {
    private Niveles() {}

    public static final long XP_POR_RONDA = 20;
    public static final long XP_EXTRA_POR_GANAR = 10;
    public static final long PREMIO_POR_NIVEL = 250;   // al subir a nivel N se regalan N × esto

    /** Experiencia necesaria para pasar del nivel dado al siguiente. No depende de cuánto apuestes. */
    public static long xpParaSubir(int nivel) {
        return 100 + 50L * (nivel - 1);
    }

    public static long apuestaMaxima(int nivel) {
        if (nivel >= 7) return 10_000;
        if (nivel >= 4) return 5_000;
        if (nivel >= 2) return 2_000;
        return 1_000;
    }

    public static String titulo(int nivel) {
        if (nivel >= 12) return "Leyenda";
        if (nivel >= 8) return "Tiburón";
        if (nivel >= 5) return "Veterano";
        if (nivel >= 3) return "Apostador";
        return "Novato";
    }
}
