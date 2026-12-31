package com.casino.servicios;

import com.casino.eventos.EventoRonda;
import com.casino.eventos.EventosCasino;
import com.casino.juegos.Accion;
import com.casino.juegos.EstadoJuego;
import com.casino.juegos.Juego;
import com.casino.juegos.RegistroJuegos;
import com.casino.modelo.Apuesta;
import com.casino.modelo.Billetera;
import com.casino.modelo.Jugador;
import com.casino.modelo.Rol;

import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.LongSupplier;

/**
 * Único punto que mueve dinero. Cada ronda tiene su propio juego (creado por el registro),
 * así varios jugadores pueden jugar a la vez sin compartir estado.
 * Es lo que llamarán los controladores de la API web.
 *
 * Al liquidar una ronda avisa a EventosCasino: de ahí se alimentan los logros y,
 * más adelante, la experiencia, las misiones y las estadísticas.
 */
public class ApuestaService {
    private final RegistroJuegos registro;
    private final EventosCasino eventos;
    private final Map<String, Ronda> rondasActivas = new ConcurrentHashMap<>();

    private volatile LongSupplier limite = () -> Long.MAX_VALUE;   // apuesta máxima según el nivel

    public ApuestaService(RegistroJuegos registro) {
        this(registro, new EventosCasino());   // sin nadie escuchando
    }

    public ApuestaService(RegistroJuegos registro, EventosCasino eventos) {
        this.registro = registro;
        this.eventos = eventos;
    }

    public void limitarApuesta(LongSupplier limite) {
        this.limite = limite;
    }

    /** Lo apostado en rondas sin terminar. Se guarda como saldo: si se cierra el casino, no se pierde. */
    public long apostadoEnJuego() {
        return rondasActivas.values().stream().mapToLong(r -> r.getApuesta().monto()).sum();
    }

    /** Olvida las rondas abiertas al cambiar de partida. */
    public void cancelarRondas() {
        rondasActivas.clear();
    }

    public EstadoRonda iniciarRonda(Jugador jugador, String juegoId, long monto) {
        Apuesta apuesta = new Apuesta(jugador, monto); // valida límites
        long maximo = limite.getAsLong();
        if (monto > maximo && jugador.getRol() != Rol.ADMIN) {
            throw new IllegalArgumentException("Tu nivel permite apostar hasta " + maximo + ". Sube de nivel para apostar más.");
        }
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
            // Ya se pagó: se avisa a quien escuche (logros...). Un fallo ahí nunca afecta al pago.
            eventos.publicar(EventoRonda.de(String.valueOf(ronda.getJugador().getId()), ronda.getJuego().getId(),
                    ronda.getApuesta().monto(), pago, estado.resultado().tipo()));
        }
        return new EstadoRonda(ronda.getId(), ronda.getJugador().getBilletera().getSaldo(), estado);
    }
}
