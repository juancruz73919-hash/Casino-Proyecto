package com.casino.servicios;

import com.casino.juegos.Accion;
import com.casino.juegos.EstadoJuego;
import com.casino.juegos.Juego;
import com.casino.juegos.RegistroJuegos;
import com.casino.modelo.Apuesta;
import com.casino.modelo.Billetera;
import com.casino.modelo.Jugador;

import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Único punto que mueve dinero. Cada ronda tiene su propio juego (creado por el registro),
 * así varios jugadores pueden jugar a la vez sin compartir estado.
 * Es lo que llamarán los controladores de la API web.
 */
public class ApuestaService {
    private final RegistroJuegos registro;
    private final Map<String, Ronda> rondasActivas = new ConcurrentHashMap<>();

    public ApuestaService(RegistroJuegos registro) {
        this.registro = registro;
    }

    public EstadoRonda iniciarRonda(Jugador jugador, String juegoId, long monto) {
        Apuesta apuesta = new Apuesta(jugador, monto); // valida límites
        Juego juego = registro.crear(juegoId);
        Billetera billetera = jugador.getBilletera();

        billetera.retirar(monto); // lanza error si no hay saldo
        try {
            juego.iniciarRonda(apuesta);
        } catch (RuntimeException e) {
            billetera.depositar(monto); // si el juego falla, se devuelve la apuesta
            throw e;
        }

        Ronda ronda = new Ronda(UUID.randomUUID().toString(), jugador, juego, apuesta);
        rondasActivas.put(ronda.getId(), ronda);
        synchronized (ronda) {
            return avanzar(ronda);
        }
    }

    public EstadoRonda ejecutarAccion(Jugador jugador, String rondaId, Accion accion) {
        Ronda ronda = rondasActivas.get(rondaId);
        if (ronda == null || ronda.getJugador().getId() != jugador.getId()) {
            throw new IllegalArgumentException("Ronda no encontrada");
        }
        synchronized (ronda) {
            ronda.getJuego().ejecutarAccion(accion);
            return avanzar(ronda);
        }
    }

    public EstadoRonda consultarRonda(Jugador jugador, String rondaId) {
        Ronda ronda = rondasActivas.get(rondaId);
        if (ronda == null || ronda.getJugador().getId() != jugador.getId()) {
            throw new IllegalArgumentException("Ronda no encontrada");
        }
        synchronized (ronda) {
            return new EstadoRonda(ronda.getId(), jugador.getBilletera().getSaldo(), ronda.getJuego().getEstado());
        }
    }

    /** Si la ronda terminó, paga una sola vez y la cierra. Siempre devuelve el estado actual. */
    private EstadoRonda avanzar(Ronda ronda) {
        EstadoJuego estado = ronda.getJuego().getEstado();
        if (estado.terminada() && !ronda.isLiquidada()) {
            long pago = estado.resultado().montoPago();
            if (pago > 0) {
                ronda.getJugador().getBilletera().depositar(pago);
            }
            ronda.marcarLiquidada();
            rondasActivas.remove(ronda.getId());
        }
        return new EstadoRonda(ronda.getId(), ronda.getJugador().getBilletera().getSaldo(), estado);
    }
}
