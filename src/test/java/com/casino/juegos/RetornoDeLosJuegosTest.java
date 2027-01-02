package com.casino.juegos;

import com.casino.aleatorio.GeneradorAleatorio;
import com.casino.apoyo.Azar;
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
import com.casino.modelo.Apuesta;
import com.casino.modelo.Jugador;
import com.casino.modelo.Rol;
import org.junit.Test;

import java.util.List;
import java.util.Map;
import java.util.Random;

import static org.junit.Assert.assertEquals;

/**
 * Cuánto devuelve cada juego, en % de lo apostado y sin contar bonos. Son los números que enseña el botón
 * "?" de cada mesa (frontend/reglas.js): si cambias los premios de un juego, esta prueba falla y te
 * recuerda que hay que cambiarlos allí también.
 */
public class RetornoDeLosJuegosTest {
    private static final Jugador JUGADOR = new Jugador(1, "Prueba", Rol.JUGADOR);

    private static long jugar(Juego juego, long monto, String accion) {
        juego.iniciarRonda(new Apuesta(JUGADOR, monto));
        juego.ejecutarAccion(Accion.de(accion));
        return juego.getEstado().resultado().montoPago();
    }

    @Test
    public void dados() {                                    // las 1.296 tiradas posibles
        long pagado = 0;
        for (int n = 0; n < 1296; n++) pagado += jugar(new Dados(Azar.fijo(n % 6, n / 6 % 6, n / 36 % 6, n / 216)), 100, "lanzar");
        assertEquals(100.0, pagado / 1296.0, 1e-9);
    }

    @Test
    public void tragamonedas() {                             // las 1.728 combinaciones
        long pagado = 0;
        for (int n = 0; n < 1728; n++) pagado += jugar(new Tragamonedas(Azar.fijo(n % 12, n / 12 % 12, n / 144)), 100, "girar");
        assertEquals(94.1, pagado / 1728.0, 0.01);
    }

    @Test
    public void ruletaDePremios() {
        long pagado = 0;
        for (int n = 0; n < 20; n++) pagado += jugar(new Ruleta(Azar.fijo(n)), 100, "girar");
        assertEquals(95.0, pagado / 20.0, 1e-9);
    }

    @Test
    public void ruletaEuropea() {                     // todas las apuestas devuelven lo mismo
        for (String apuesta : List.of("pleno_0", "pleno_17", "rojo", "negro", "par", "impar", "falta", "pasa", "docena_1", "docena_3", "columna_2")) {
            long pagado = 0;
            for (int n = 0; n < 37; n++) pagado += jugar(new RuletaEuropea(Azar.fijo(n)), 100, apuesta);
            assertEquals(apuesta, 97.3, pagado / 37.0, 0.01);
        }
    }

    @Test
    public void pesca() {
        long pagado = 0;
        for (int n = 0; n < 2000; n++) pagado += jugar(new Pesca(Azar.fijo(n), RegistroPesca.NINGUNO), 100, "pescar");
        assertEquals(95.0, pagado / 2000.0, 0.1);
    }

    @Test
    public void raspa() {                             // los 10.000 cartones de cada tipo
        raspa(500, 90);
        raspa(1_000, 93);
        raspa(1_500, 96);
    }

    private static void raspa(long precio, double esperado) {
        Random relleno = new Random(5);
        long pagado = 0;
        for (int n = 0; n < 10_000; n++) pagado += jugar(new Raspa(Azar.fijoYLuego(relleno, n)), precio, "raspar");
        assertEquals(esperado, 100.0 * pagado / (10_000 * precio), 0.3);
    }

    @Test
    public void torre() {                             // igual se cobre donde se cobre
        for (int pisos = 1; pisos <= 8; pisos++) torre("normal", 1, pisos);
        for (int pisos = 1; pisos <= 5; pisos++) torre("dificil", 2, pisos);
    }

    private static void torre(String modo, int dragones, int pisos) {
        Torre torre = new Torre(limite -> dragones == 1 ? 1 : 0);    // siempre se salva la puerta izquierda
        torre.iniciarRonda(new Apuesta(JUGADOR, 10_000));
        for (int i = 0; i < pisos; i++) torre.ejecutarAccion(Accion.de("izquierda", Map.of("modo", modo)));
        if (!torre.getEstado().terminada()) torre.ejecutarAccion(Accion.de("cobrar"));
        double probabilidad = Math.pow((3 - dragones) / 3.0, pisos);
        assertEquals(96.0, torre.getEstado().resultado().montoPago() * probabilidad / 100, 0.2);
    }

    @Test
    public void cohete() {                            // cobrando siempre en el mismo multiplicador
        for (double retiro : new double[] {1.5, 2, 5}) cohete(retiro);
    }

    private static void cohete(double retiro) {
        GeneradorAleatorio azar = Azar.semilla(3);
        long[] ahora = {0};
        long pagado = 0;
        int rondas = 200_000;
        for (int i = 0; i < rondas; i++) {
            Crash c = new Crash(azar, () -> ahora[0]);
            c.iniciarRonda(new Apuesta(JUGADOR, 10_000));
            ahora[0] += 2_500_000_000L + (long) (Math.log(retiro) / 0.1 * 1e9) + 1_000_000;
            c.ejecutarAccion(Accion.de("retirar"));
            pagado += c.getEstado().resultado().montoPago();
        }
        assertEquals(96.0, pagado / (100.0 * rondas), 1.5);
    }

    @Test
    public void carreras() {                                 // los cuatro caballos ganan una de cada cuatro
        GeneradorAleatorio azar = Azar.semilla(11);
        for (String caballo : Carreras.CABALLOS) {
            long pagado = 0;
            for (int i = 0; i < 40_000; i++) pagado += jugar(new Carreras(azar), 100, caballo);
            assertEquals(caballo, 50.0, pagado / 40_000.0, 1.5);
        }
    }

    @Test
    public void blackjack() {                                // pidiendo como el crupier: hasta llegar a 17
        GeneradorAleatorio azar = Azar.semilla(21);
        long pagado = 0;
        int rondas = 200_000;
        Blackjack b = new Blackjack(azar);
        for (int i = 0; i < rondas; i++) {
            b.iniciarRonda(new Apuesta(JUGADOR, 100));
            while (!b.getEstado().terminada()) {
                b.ejecutarAccion(Accion.de((int) b.getEstado().datos().get("valorJugador") < 17 ? "pedir" : "plantarse"));
            }
            pagado += b.getEstado().resultado().montoPago();
        }
        assertEquals(94.5, pagado / (double) rondas, 1.2);
    }
}
