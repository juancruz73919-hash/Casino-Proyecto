package com.casino.aleatorio;

/** Toda la aleatoriedad del casino pasa por aquí (así se puede probar con valores fijos). */
public interface GeneradorAleatorio {
    /** Devuelve un entero de 0 a limite-1. */
    int siguienteEntero(int limite);
}
