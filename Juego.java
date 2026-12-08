import java.util.List;

public interface Juego {
    String getId();
    String getNombre();
    void iniciarRonda(Apuesta apuesta);
    void ejecutarAccion(Accion accion);
    List<Accion> getAccionesDisponibles();
    boolean rondaTerminada();
    String getEstado();
    ResultadoJuego getResultado();
}