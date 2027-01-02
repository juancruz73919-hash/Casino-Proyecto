package com.casino.jefes;

import org.junit.Test;

import static org.junit.Assert.assertEquals;

public class CombinacionTest {
    private static void es(Combinacion esperada, String... tiradas) {
        for (String t : tiradas) assertEquals(t, esperada, Combinacion.de(t.chars().map(c -> c - '0').toArray()));
    }

    @Test
    public void reconoceCadaJugada() {
        es(Combinacion.QUINTILLA, "66666");
        es(Combinacion.POKER, "25555");
        es(Combinacion.ESCALERA, "65432", "12345");
        es(Combinacion.FULL, "33322");
        es(Combinacion.TRIO, "33321");
        es(Combinacion.ESCALERA_CORTA, "12344", "13456", "12346");
        es(Combinacion.DOBLE_PAR, "11225");
        es(Combinacion.PAR, "11246");
        es(Combinacion.NADA, "12356");
    }
}
