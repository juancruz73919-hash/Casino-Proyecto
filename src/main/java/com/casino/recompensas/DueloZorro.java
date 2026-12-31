package com.casino.recompensas;

import com.casino.aleatorio.GeneradorAleatorio;

import java.util.List;

/**
 * El jefe de la casa: un duelo de kitsune-ken, el "piedra, papel o tijera" japonés del zorro.
 * El zorro vence al alcalde, el alcalde al cazador y el cazador al zorro. Gana quien llegue a 3.
 * Antes de cada ronda el zorro anuncia una seña, y la cumple solo un porcentaje de las veces
 * (que se le dice al jugador). Los empates se repiten.
 */
final class DueloZorro {
    static final int PARA_GANAR = 3;
    static final List<String> SENAS = List.of("zorro", "cazador", "alcalde");   // cada una pierde contra la siguiente

    final int palabra;       // % de veces que cumple lo anunciado
    int mios;
    int suyos;
    String pista;

    DueloZorro(int palabra, int mios, int suyos, String pista) {
        this.palabra = palabra;
        this.mios = mios;
        this.suyos = suyos;
        this.pista = pista;
    }

    static DueloZorro nuevo(int palabra, GeneradorAleatorio azar) {
        return new DueloZorro(palabra, 0, 0, SENAS.get(azar.siguienteEntero(3)));
    }

    record Jugada(String zorro, int resultado) {}   // 1 ganas, 0 empate, -1 pierdes

    Jugada jugar(String mia, GeneradorAleatorio azar) {
        int yo = SENAS.indexOf(mia);
        if (yo < 0) throw new IllegalArgumentException("Elige zorro, cazador o alcalde.");
        int el = SENAS.indexOf(pista);
        if (azar.siguienteEntero(100) >= palabra) el = (el + 1 + azar.siguienteEntero(2)) % 3;
        int resultado = yo == el ? 0 : yo == (el + 1) % 3 ? 1 : -1;
        if (resultado > 0) mios++;
        if (resultado < 0) suyos++;
        pista = SENAS.get(azar.siguienteEntero(3));
        return new Jugada(SENAS.get(el), resultado);
    }

    boolean terminado() {
        return mios >= PARA_GANAR || suyos >= PARA_GANAR;
    }
}
