public interface Juego {
    String getId();
    String getNombre();
    void iniciarRonda(Apuesta apuesta);
    void ejecutarAccion(Accion accion);
    boolean rondaTerminada();
    String getEstado();
    ResultadoJuego getResultado();
}