import java.util.List;


public class Blackjack implements Juego {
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
        if (bjJugador && bjCrupier) {
            finalizar(ResultadoJuego.Tipo.EMPATE, 1.0, "Ambos tienen blackjack. Empate.");
        } else if (bjJugador) {
            finalizar(ResultadoJuego.Tipo.GANA, 2.5, "¡Blackjack! Pagas 3:2.");
        } else if (bjCrupier) {
            finalizar(ResultadoJuego.Tipo.PIERDE, 0.0, "El crupier tiene blackjack.");
        }
    }

    @Override
    public void ejecutarAccion(Accion accion) {
        if (terminada) {
            throw new IllegalStateException("No hay una ronda en curso");
        }
        switch (accion) {
            case PEDIR:
                manoJugador.agregar(baraja.sacarCarta());
                if (manoJugador.sePaso()) {
                    finalizar(ResultadoJuego.Tipo.PIERDE, 0.0, "Te pasaste de 21.");
                } else if (manoJugador.calcularValor() == 21) {
                    turnoCrupier();
                }
                break;
            case PLANTARSE:
                turnoCrupier();
                break;
            default:
                throw new IllegalArgumentException("Acción no válida en blackjack: " + accion);
        }
    }
    @Override
    public List<Accion> getAccionesDisponibles() {
        return terminada ? List.of() : List.of(Accion.PEDIR, Accion.PLANTARSE);
    }

    private void turnoCrupier() {
        // El crupier pide hasta llegar a 17 o más
        while (manoCrupier.calcularValor() < 17) {
            manoCrupier.agregar(baraja.sacarCarta());
        }
        int jugador = manoJugador.calcularValor();
        int crupier = manoCrupier.calcularValor();

        if (manoCrupier.sePaso()) {
            finalizar(ResultadoJuego.Tipo.GANA, 2.0, "El crupier se pasó. ¡Ganas!");
        } else if (jugador > crupier) {
            finalizar(ResultadoJuego.Tipo.GANA, 2.0, "¡Ganas! " + jugador + " contra " + crupier + ".");
        } else if (jugador < crupier) {
            finalizar(ResultadoJuego.Tipo.PIERDE, 0.0, "Pierdes. " + jugador + " contra " + crupier + ".");
        } else {
            finalizar(ResultadoJuego.Tipo.EMPATE, 1.0, "Empate. Recuperas tu apuesta.");
        }
    }

    private void finalizar(ResultadoJuego.Tipo tipo, double multiplicador, String mensaje) {
        double pago = apuesta.getMonto() * multiplicador;
        this.resultado = new ResultadoJuego(tipo, pago, mensaje);
        this.terminada = true;
    }

    @Override
    public boolean rondaTerminada() { return terminada; }

    @Override
    public String getEstado() {
        String crupier;
        if (terminada) {
            crupier = manoCrupier.toString();
        } else {
            crupier = "[" + manoCrupier.getCartas().get(0) + ", carta oculta]";
        }
        return "Crupier: " + crupier + "\nTú: " + manoJugador;
    }

    @Override
    public ResultadoJuego getResultado() {
        if (!terminada) {
            throw new IllegalStateException("La ronda no ha terminado");
        }
        return resultado;
    }
}