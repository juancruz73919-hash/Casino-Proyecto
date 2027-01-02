package com.casino.juegos.blackjack;

import com.casino.aleatorio.GeneradorAleatorio;
import com.casino.cartas.Baraja;
import com.casino.cartas.Carta;
import com.casino.juegos.Accion;
import com.casino.juegos.EstadoJuego;
import com.casino.juegos.Juego;
import com.casino.modelo.Apuesta;
import com.casino.modelo.ResultadoJuego;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

public class Blackjack implements Juego {
    public static final String PEDIR = "pedir";
    public static final String PLANTARSE = "plantarse";

    private final Baraja baraja;
    private final Mano manoJugador = new Mano();
    private final Mano manoCrupier = new Mano();

    private Apuesta apuesta;
    private boolean terminada = true;
    private ResultadoJuego resultado;

    public Blackjack(GeneradorAleatorio generador) {
        this.baraja = new Baraja(generador);
    }

    @Override
    public String getId() { return "blackjack"; }

    @Override
    public String getNombre() { return "Blackjack"; }

    @Override
    public void iniciarRonda(Apuesta apuesta) {
        if (baraja.cartasRestantes() < 15) {
            baraja.reiniciar();
        }
        this.apuesta = apuesta;
        this.resultado = null;
        this.terminada = false;

        manoJugador.limpiar();
        manoCrupier.limpiar();
        manoJugador.agregar(baraja.sacarCarta());
        manoCrupier.agregar(baraja.sacarCarta());
        manoJugador.agregar(baraja.sacarCarta());
        manoCrupier.agregar(baraja.sacarCarta());

        // Blackjack natural: la ronda se resuelve de inmediato
        boolean bjJugador = manoJugador.esBlackjack();
        boolean bjCrupier = manoCrupier.esBlackjack();
        long monto = apuesta.monto();
        if (bjJugador && bjCrupier) {
            finalizar(ResultadoJuego.Tipo.EMPATE, monto, "Ambos tienen blackjack. Empate.");
        } else if (bjJugador) {
            finalizar(ResultadoJuego.Tipo.GANA, monto * 5 / 2, "¡Blackjack! Cobras ×2,5.");
        } else if (bjCrupier) {
            finalizar(ResultadoJuego.Tipo.PIERDE, 0, "El crupier tiene blackjack.");
        }
    }

    @Override
    public void ejecutarAccion(Accion accion) {
        if (terminada) {
            throw new IllegalStateException("No hay una ronda en curso");
        }
        switch (accion.nombre()) {
            case PEDIR -> {
                manoJugador.agregar(baraja.sacarCarta());
                if (manoJugador.sePaso()) {
                    finalizar(ResultadoJuego.Tipo.PIERDE, 0, "Te pasaste de 21.");
                } else if (manoJugador.calcularValor() == 21) {
                    turnoCrupier();
                }
            }
            case PLANTARSE -> turnoCrupier();
            default -> throw new IllegalArgumentException("Acción no válida en blackjack: " + accion.nombre());
        }
    }

    private void turnoCrupier() {
        // El crupier pide hasta llegar a 17 o más
        while (manoCrupier.calcularValor() < 17) {
            manoCrupier.agregar(baraja.sacarCarta());
        }
        int jugador = manoJugador.calcularValor();
        int crupier = manoCrupier.calcularValor();
        long monto = apuesta.monto();

        if (manoCrupier.sePaso()) {
            finalizar(ResultadoJuego.Tipo.GANA, monto * 2, "El crupier se pasó. ¡Ganas!");
        } else if (jugador > crupier) {
            finalizar(ResultadoJuego.Tipo.GANA, monto * 2, "¡Ganas! " + jugador + " contra " + crupier + ".");
        } else if (jugador < crupier) {
            finalizar(ResultadoJuego.Tipo.PIERDE, 0, "Pierdes. " + jugador + " contra " + crupier + ".");
        } else {
            finalizar(ResultadoJuego.Tipo.EMPATE, monto, "Empate. Recuperas tu apuesta.");
        }
    }

    private void finalizar(ResultadoJuego.Tipo tipo, long pago, String mensaje) {
        this.resultado = new ResultadoJuego(tipo, pago, mensaje);
        this.terminada = true;
    }

    @Override
    public EstadoJuego getEstado() {
        if (apuesta == null) {
            throw new IllegalStateException("Aún no se ha iniciado ninguna ronda");
        }
        List<Map<String, Object>> cartasCrupier = new ArrayList<>();
        Map<String, Object> datos = new LinkedHashMap<>();
        datos.put("jugador", mapas(manoJugador.getCartas()));
        datos.put("valorJugador", manoJugador.calcularValor());

        String textoCrupier;
        if (terminada) {
            cartasCrupier.addAll(mapas(manoCrupier.getCartas()));
            datos.put("valorCrupier", manoCrupier.calcularValor());
            textoCrupier = manoCrupier.toString();
        } else {
            Carta visible = manoCrupier.getCartas().get(0);
            cartasCrupier.add(visible.aMapa());
            Map<String, Object> oculta = Map.of("oculta", true);
            cartasCrupier.add(oculta);
            textoCrupier = "[" + visible + ", carta oculta]";
        }
        datos.put("crupier", cartasCrupier);

        String texto = "Crupier: " + textoCrupier + "\nTú: " + manoJugador;
        List<String> acciones = terminada ? List.of() : List.of(PEDIR, PLANTARSE);
        return new EstadoJuego(terminada, acciones, texto, datos, terminada ? resultado : null);
    }

    private static List<Map<String, Object>> mapas(List<Carta> cartas) {
        List<Map<String, Object>> lista = new ArrayList<>();
        for (Carta c : cartas) lista.add(c.aMapa());
        return lista;
    }
}
