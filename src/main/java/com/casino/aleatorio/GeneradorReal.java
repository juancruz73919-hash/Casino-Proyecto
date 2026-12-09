package com.casino.aleatorio;

import java.security.SecureRandom;

/** Implementación real. SecureRandom evita que un jugador pueda predecir los resultados. */
public class GeneradorReal implements GeneradorAleatorio {
    private final SecureRandom random = new SecureRandom();

    @Override
    public int siguienteEntero(int limite) {
        return random.nextInt(limite);
    }
}
