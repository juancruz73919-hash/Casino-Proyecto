package com.casino.juegos.pesca;

import com.casino.aleatorio.GeneradorAleatorio;
import com.casino.juegos.Accion;
import com.casino.juegos.EstadoJuego;
import com.casino.juegos.Juego;
import com.casino.modelo.Apuesta;
import com.casino.modelo.ResultadoJuego;

import java.text.DecimalFormat;
import java.text.DecimalFormatSymbols;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * Pesca de koi: lanzas el anzuelo y pica algo al azar según los pesos de ESPECIES. Una acción: "pescar".
 *
 * Retorno teórico = suma(peso × porcentaje) / suma(pesos) = 95 %. Si cambias la lista, vuelve a
 * calcularlo. El pago se redondea hacia abajo.
 */
public class Pesca implements Juego {
    public static final String PESCAR = "pescar";

    /** No es un pez: ni se colecciona ni paga. */
    public static final String BOTA = "bota";

    public static final List<Pez> ESPECIES = List.of(
            new Pez(BOTA, "Bota vieja", 0, 773, 24, 31),
            new Pez("carpa_gris", "Carpa gris", 40, 350, 18, 45),
            new Pez("carpa_azul", "Carpa azul", 40, 350, 20, 48),
            new Pez("koi_naranja", "Koi naranja", 150, 200, 25, 60),
            new Pez("koi_limon", "Koi limón", 150, 160, 25, 60),
            new Pez("koi_kohaku", "Koi kohaku", 300, 80, 35, 75),
            new Pez("koi_tancho", "Koi tancho", 300, 60, 35, 75),
            new Pez("koi_dorado", "Koi dorado", 1_500, 14, 50, 95),
            new Pez("koi_platino", "Koi platino", 1_500, 10, 50, 95),
            new Pez("dragon", "Dragón del estanque", 10_000, 3, 180, 320));

    private static final int TOTAL = ESPECIES.stream().mapToInt(Pez::peso).sum();

    private final GeneradorAleatorio generador;
    private final RegistroPesca registro;
    private Apuesta apuesta;
    private boolean terminada = true;
    private ResultadoJuego resultado;
    private Pez pez;
    private int cm;
    private RegistroPesca.Captura captura;

    public Pesca(GeneradorAleatorio generador, RegistroPesca registro) {
        this.generador = generador;
        this.registro = registro;
    }

    @Override
    public String getId() { return "pesca"; }

    @Override
    public String getNombre() { return "Pesca de koi"; }

    /** Probabilidad de que salga, como texto: "17,5 %". */
    static String textoProbabilidad(Pez p) {
        return new DecimalFormat("0.##", DecimalFormatSymbols.getInstance(Locale.GERMANY)).format(100.0 * p.peso() / TOTAL) + " %";
    }

    @Override
    public void iniciarRonda(Apuesta apuesta) {
        this.apuesta = apuesta;
        this.resultado = null;
        this.pez = null;
        this.terminada = false;
    }

    @Override
    public void ejecutarAccion(Accion accion) {
        if (terminada) {
            throw new IllegalStateException("No hay una ronda en curso");
        }
        if (!PESCAR.equals(accion.nombre())) {
            throw new IllegalArgumentException("Acción no válida en la pesca: " + accion.nombre());
        }
        pez = sortear();
        cm = pez.minCm() + generador.siguienteEntero(pez.maxCm() - pez.minCm() + 1);
        captura = registro.registrar(pez, cm);

        long monto = apuesta.monto();
        long pago = monto * pez.porcentaje() / 100;
        ResultadoJuego.Tipo tipo = pago > monto ? ResultadoJuego.Tipo.GANA : ResultadoJuego.Tipo.PIERDE;
        String mensaje = pez.id().equals(BOTA) ? "Sacaste una bota vieja. Perdiste tu apuesta."
                : pago > monto ? "¡Pescaste: " + pez.nombre() + " de " + cm + " cm!"
                : pez.nombre() + " de " + cm + " cm: recuperas una parte.";
        resultado = new ResultadoJuego(tipo, pago, mensaje);
        terminada = true;
    }

    private Pez sortear() {
        int n = generador.siguienteEntero(TOTAL);
        for (Pez p : ESPECIES) {
            n -= p.peso();
            if (n < 0) return p;
        }
        throw new IllegalStateException("Pesos mal definidos");
    }

    @Override
    public EstadoJuego getEstado() {
        if (apuesta == null) {
            throw new IllegalStateException("Aún no se ha iniciado ninguna ronda");
        }
        Map<String, Object> datos = new LinkedHashMap<>();
        if (pez != null) {
            datos.put("pez", pez.id());
            datos.put("nombre", pez.nombre());
            datos.put("cm", cm);
            datos.put("porcentaje", pez.porcentaje());
            datos.put("nueva", captura.nueva());
            datos.put("record", captura.record());
        }
        return new EstadoJuego(terminada, terminada ? List.of() : List.of(PESCAR),
                terminada ? resultado.mensaje() : "El estanque está tranquilo. Lanza el anzuelo.",
                datos, terminada ? resultado : null);
    }
}
