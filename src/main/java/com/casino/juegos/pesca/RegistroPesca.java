package com.casino.juegos.pesca;

/** Quien apunta lo que se pesca (el acuario). El juego solo le avisa; no sabe dónde se guarda. */
@FunctionalInterface
public interface RegistroPesca {

    /** @param nueva primera vez que sale esa especie; @param record es el más grande de su especie */
    record Captura(boolean nueva, boolean record) {}

    RegistroPesca NINGUNO = (pez, cm) -> new Captura(false, false);

    Captura registrar(Pez pez, int cm);
}
