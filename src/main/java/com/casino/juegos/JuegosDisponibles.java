package com.casino.juegos;

import com.casino.aleatorio.GeneradorAleatorio;
import com.casino.juegos.blackjack.Blackjack;
import com.casino.juegos.dados.Dados;

/**
 * ÚNICO lugar donde se activan los juegos. Para agregar uno nuevo:
 * crear su clase (implements Juego) y añadir una línea aquí.
 */
public final class JuegosDisponibles {
    private JuegosDisponibles() {}

    public static RegistroJuegos crear(GeneradorAleatorio generador) {
        RegistroJuegos registro = new RegistroJuegos();
        registro.registrar(() -> new Blackjack(generador));
        registro.registrar(() -> new Dados(generador));
        return registro;
    }
}
