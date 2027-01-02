package com.casino.servicios;

import com.casino.aleatorio.GeneradorAleatorio;
import com.casino.apoyo.Azar;
import com.casino.juegos.Accion;
import com.casino.juegos.JuegosDisponibles;
import com.casino.modelo.Jugador;
import com.casino.modelo.Rol;
import org.junit.Test;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertThrows;
import static org.junit.Assert.assertTrue;

public class ApuestaServiceTest {
    private final Jugador jugador = new Jugador(1, "Prueba", Rol.JUGADOR);          // empieza con 1.000

    private ApuestaService con(int... dados) {
        GeneradorAleatorio[] azar = {Azar.fijo()};
        ApuestaService s = new ApuestaService(JuegosDisponibles.crear(limite -> azar[0].siguienteEntero(limite)));
        azar[0] = Azar.fijo(dados);        // después de crear los juegos: el blackjack baraja al nacer
        return s;
    }

    @Test
    public void ganarPagaElDobleUnaSolaVez() {
        ApuestaService s = con(5, 5, 0, 0);
        EstadoRonda r = s.iniciarRonda(jugador, "dados", 300);
        assertEquals(700, r.saldo());
        assertEquals(300, s.apostadoEnJuego());
        assertEquals(1_300, s.ejecutarAccion(jugador, r.rondaId(), Accion.de("lanzar")).saldo());
        assertThrows(IllegalArgumentException.class, () -> s.ejecutarAccion(jugador, r.rondaId(), Accion.de("lanzar")));
        assertEquals(1_300, jugador.getBilletera().getSaldo());
        assertEquals(0, s.apostadoEnJuego());
    }

    @Test
    public void perderNoPaga() {
        ApuestaService s = con(0, 0, 5, 5);
        EstadoRonda r = s.iniciarRonda(jugador, "dados", 300);
        assertEquals(700, s.ejecutarAccion(jugador, r.rondaId(), Accion.de("lanzar")).saldo());
    }

    @Test
    public void apuestasQueNoValen() {
        ApuestaService s = con();
        assertThrows("menos del mínimo", IllegalArgumentException.class, () -> s.iniciarRonda(jugador, "dados", 5));
        assertThrows("más del máximo", IllegalArgumentException.class, () -> s.iniciarRonda(jugador, "dados", 20_000));
        assertThrows("no alcanza", IllegalStateException.class, () -> s.iniciarRonda(jugador, "dados", 1_500));
        s.limitarApuesta(() -> 200);
        String error = assertThrows(IllegalArgumentException.class, () -> s.iniciarRonda(jugador, "dados", 300)).getMessage();
        assertTrue(error.contains("nivel"));
        assertEquals("ningún intento cobró nada", 1_000, jugador.getBilletera().getSaldo());
    }

    @Test
    public void nadieTocaLaRondaDeOtro() {
        ApuestaService s = con(5, 5, 0, 0);
        EstadoRonda r = s.iniciarRonda(jugador, "dados", 100);
        Jugador otro = new Jugador(2, "Otro", Rol.JUGADOR);
        assertThrows(IllegalArgumentException.class, () -> s.ejecutarAccion(otro, r.rondaId(), Accion.de("lanzar")));
    }
}
