package com.casino.recompensas;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/** Reglas de niveles: cuánta experiencia pide cada uno, su título y la apuesta máxima que permite. */
public final class Niveles {
    private Niveles() {}

    public static final long XP_POR_RONDA = 20;
    public static final long XP_EXTRA_POR_GANAR = 10;
    public static final int NIVEL_MULTIPLICADOR_MAXIMO = 10;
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

    /**
     * Multiplicador de lo que ganas, en centésimas: nivel 1 = ×1, nivel 2 = ×1,1... nivel 9 = ×1,8
     * y desde el nivel 10, ×2. Se aplica a la ganancia de la ronda, no a la apuesta que recuperas.
     */
    public static int multiplicador(int nivel) {
        return nivel >= NIVEL_MULTIPLICADOR_MAXIMO ? 200 : 100 + 10 * (nivel - 1);
    }

    /** Los niveles en los que sube la apuesta máxima, para que la página ponga los candados. */
    public static List<Map<String, Object>> limites() {
        List<Map<String, Object>> lista = new ArrayList<>();
        for (int n = 1; n <= 20; n++) {
            if (n == 1 || apuestaMaxima(n) > apuestaMaxima(n - 1)) lista.add(Map.of("nivel", n, "maximo", apuestaMaxima(n)));
        }
        return lista;
    }

    public static String titulo(int nivel) {
        if (nivel >= 12) return "Leyenda";
        if (nivel >= 8) return "Tiburón";
        if (nivel >= 5) return "Veterano";
        if (nivel >= 3) return "Apostador";
        return "Novato";
    }
}
