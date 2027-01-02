package com.casino.juegos.blackjack;

import com.casino.cartas.Carta;
import com.casino.cartas.Palo;
import com.casino.cartas.Valor;
import org.junit.Test;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

public class ManoTest {
    private static Mano de(Valor... valores) {
        Mano m = new Mano();
        for (Valor v : valores) m.agregar(new Carta(Palo.PICAS, v));
        return m;
    }

    @Test
    public void elAsValeOnceHastaQueTePasas() {
        assertEquals(18, de(Valor.AS, Valor.SIETE).calcularValor());
        assertEquals(17, de(Valor.AS, Valor.SIETE, Valor.NUEVE).calcularValor());
        assertEquals(12, de(Valor.AS, Valor.AS).calcularValor());
        assertEquals(21, de(Valor.AS, Valor.AS, Valor.NUEVE).calcularValor());
    }

    @Test
    public void blackjackSonSoloDosCartas() {
        assertTrue(de(Valor.AS, Valor.K).esBlackjack());
        assertFalse(de(Valor.SIETE, Valor.SIETE, Valor.SIETE).esBlackjack());
    }

    @Test
    public void pasarse() {
        assertTrue(de(Valor.K, Valor.Q, Valor.DOS).sePaso());
        assertFalse(de(Valor.K, Valor.Q, Valor.AS).sePaso());
    }
}
