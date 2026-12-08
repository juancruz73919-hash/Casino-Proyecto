public class Apuesta {
    private final Jugador jugador;
    private final double monto;

    public Apuesta(Jugador jugador, double monto) {
        if (monto < ConfiguracionesCasino.APUESTA_MINIMA
                || monto > ConfiguracionesCasino.APUESTA_MAXIMA) {
            throw new IllegalArgumentException("Apuesta fuera de los límites");
        }
        this.jugador = jugador;
        this.monto = monto;
    }

    public Jugador getJugador() { return jugador; }
    public double getMonto() { return monto; }
}