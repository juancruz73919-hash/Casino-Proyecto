package com.casino.juegos;

import com.casino.aleatorio.GeneradorAleatorio;
import com.casino.juegos.blackjack.Blackjack;
import com.casino.juegos.carreras.Carreras;
import com.casino.juegos.crash.Crash;
import com.casino.juegos.dados.Dados;
import com.casino.juegos.pesca.Pesca;
import com.casino.juegos.pesca.RegistroPesca;
import com.casino.juegos.raspa.Raspa;
import com.casino.juegos.ruleta.Ruleta;
import com.casino.juegos.ruletaeuropea.RuletaEuropea;
import com.casino.juegos.torre.Torre;
import com.casino.juegos.tragamonedas.Tragamonedas;

/**
 * ÚNICO lugar donde se activan los juegos. Para agregar uno nuevo:
 * crear su clase (implements Juego) y añadir una línea aquí.
 */
public final class JuegosDisponibles {
    private JuegosDisponibles() {}

    public static RegistroJuegos crear(GeneradorAleatorio generador) {
        return crear(generador, RegistroPesca.NINGUNO);
    }

    /** @param acuario quien guarda los peces que salen en la pesca */
    public static RegistroJuegos crear(GeneradorAleatorio generador, RegistroPesca acuario) {
        RegistroJuegos registro = new RegistroJuegos();
        registro.registrar(() -> new Blackjack(generador));
        registro.registrar(() -> new Dados(generador));
        registro.registrar(() -> new Tragamonedas(generador));
        registro.registrar(() -> new Ruleta(generador));
        registro.registrar(() -> new Carreras(generador));
        registro.registrar(() -> new RuletaEuropea(generador));
        registro.registrar(() -> new Crash(generador));
        registro.registrar(() -> new Raspa(generador));
        registro.registrar(() -> new Torre(generador));
        registro.registrar(() -> new Pesca(generador, acuario));
        return registro;
    }
}
