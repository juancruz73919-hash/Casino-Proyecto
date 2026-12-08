import java.util.List;

public class Dados implements Juego {
    private final GeneradorAleatorio generador;

    private Apuesta apuesta;
    private boolean terminada = true;
    private boolean lanzado = false;
    private ResultadoJuego resultado;
    private int jugador1, jugador2, casa1, casa2;

    public Dados(GeneradorAleatorio generador) {
        this.generador = generador;
    }

    @Override
    public String getId() { return "dados"; }

    @Override
    public String getNombre() { return "Dados contra la casa"; }

    @Override
    public void iniciarRonda(Apuesta apuesta) {
        this.apuesta = apuesta;
        this.resultado = null;
        this.terminada = false;
        this.lanzado = false;
    }

    @Override
    public void ejecutarAccion(Accion accion) {
        if (terminada) {
            throw new IllegalStateException("No hay una ronda en curso");
        }
        if (accion != Accion.LANZAR) {
            throw new IllegalArgumentException("Acción no válida en dados: " + accion);
        }
        jugador1 = lanzarDado();
        jugador2 = lanzarDado();
        casa1 = lanzarDado();
        casa2 = lanzarDado();
        lanzado = true;

        int totalJugador = jugador1 + jugador2;
        int totalCasa = casa1 + casa2;
        double monto = apuesta.getMonto();

        if (totalJugador > totalCasa) {
            resultado = new ResultadoJuego(ResultadoJuego.Tipo.GANA, monto * 2,
                    "¡Ganas! " + totalJugador + " contra " + totalCasa + ".");
        } else if (totalJugador < totalCasa) {
            resultado = new ResultadoJuego(ResultadoJuego.Tipo.PIERDE, 0,
                    "Pierdes. " + totalJugador + " contra " + totalCasa + ".");
        } else {
            resultado = new ResultadoJuego(ResultadoJuego.Tipo.EMPATE, monto,
                    "Empate. Recuperas tu apuesta.");
        }
        terminada = true;
    }

    private int lanzarDado() {
        return generador.siguienteEntero(6) + 1;
    }

    @Override
    public List<Accion> getAccionesDisponibles() {
        return terminada ? List.of() : List.of(Accion.LANZAR);
    }

    @Override
    public boolean rondaTerminada() { return terminada; }

    @Override
    public String getEstado() {
        if (!lanzado) {
            return "Listo para lanzar los dados.";
        }
        return "Tú: [" + jugador1 + "] [" + jugador2 + "] = " + (jugador1 + jugador2)
                + "\nCasa: [" + casa1 + "] [" + casa2 + "] = " + (casa1 + casa2);
    }

    @Override
    public ResultadoJuego getResultado() {
        if (!terminada) {
            throw new IllegalStateException("La ronda no ha terminado");
        }
        return resultado;
    }
}