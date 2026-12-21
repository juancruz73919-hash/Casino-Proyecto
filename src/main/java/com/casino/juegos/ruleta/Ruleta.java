package com.casino.juegos.ruleta;

import com.casino.aleatorio.GeneradorAleatorio;
import com.casino.juegos.Accion;
import com.casino.juegos.EstadoJuego;
import com.casino.juegos.Juego;
import com.casino.modelo.Apuesta;
import com.casino.modelo.ResultadoJuego;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Ruleta de premios: una rueda de 20 casillas, cada una devuelve un porcentaje de lo apostado
 * (300 = triple, 100 = recuperas lo apostado, 0 = lo pierdes todo). Una sola acción: "girar".
 *
 * Para cambiar los premios solo hay que editar la lista RUEDA (el orden es el de la rueda dibujada;
 * el frontend la dibuja sola a partir de esta lista). Con la rueda actual el retorno teórico es 95%.
 * El pago se redondea hacia abajo (apuesta 15 al 125% -> 18).
 */
public class Ruleta implements Juego {
    public static final String GIRAR = "girar";

    private record Casilla(String etiqueta, int porcentaje, String mensaje) {}

    private static final Casilla TRIPLE        = new Casilla("×3", 300, "¡Triple! Recibes 3 veces tu apuesta.");
    private static final Casilla DOBLE         = new Casilla("×2", 200, "¡Doble! Recibes el doble de tu apuesta.");
    private static final Casilla GANAS_POCO    = new Casilla("+25%", 125, "Ganas un poco: recibes un 25% más.");
    private static final Casilla NEUTRA        = new Casilla("Igual", 100, "Casilla neutra. Recuperas tu apuesta.");
    private static final Casilla PIERDES_POCO  = new Casilla("−10%", 90, "Pierdes un poco: el 10% de tu apuesta.");
    private static final Casilla PIERDES_20    = new Casilla("−20%", 80, "Pierdes el 20% de tu apuesta.");
    private static final Casilla PIERDES_MITAD = new Casilla("−50%", 50, "Pierdes la mitad de tu apuesta.");
    private static final Casilla PIERDES_TODO  = new Casilla("−100%", 0, "Pierdes toda tu apuesta.");

    /** Casillas en el orden en que aparecen en la rueda (tienen todas la misma probabilidad). */
    private static final Casilla[] RUEDA = {
            TRIPLE, PIERDES_20, NEUTRA, PIERDES_TODO, GANAS_POCO,
            PIERDES_POCO, PIERDES_MITAD, NEUTRA, DOBLE, PIERDES_20,
            PIERDES_POCO, GANAS_POCO, PIERDES_MITAD, NEUTRA, PIERDES_POCO,
            PIERDES_TODO, PIERDES_20, NEUTRA, PIERDES_MITAD, PIERDES_POCO
    };

    private final GeneradorAleatorio generador;

    private Apuesta apuesta;
    private boolean terminada = true;
    private ResultadoJuego resultado;
    private int indice = -1; // casilla en la que cayó la rueda (-1 = aún no gira)

    public Ruleta(GeneradorAleatorio generador) {
        this.generador = generador;
    }

    @Override
    public String getId() { return "ruleta"; }

    @Override
    public String getNombre() { return "Ruleta de premios"; }

    @Override
    public void iniciarRonda(Apuesta apuesta) {
        this.apuesta = apuesta;
        this.resultado = null;
        this.indice = -1;
        this.terminada = false;
    }

    @Override
    public void ejecutarAccion(Accion accion) {
        if (terminada) {
            throw new IllegalStateException("No hay una ronda en curso");
        }
        if (!GIRAR.equals(accion.nombre())) {
            throw new IllegalArgumentException("Acción no válida en la ruleta: " + accion.nombre());
        }
        indice = generador.siguienteEntero(RUEDA.length);
        Casilla casilla = RUEDA[indice];

        long monto = apuesta.monto();
        long pago = monto * casilla.porcentaje() / 100;
        ResultadoJuego.Tipo tipo = pago > monto ? ResultadoJuego.Tipo.GANA
                : pago == monto ? ResultadoJuego.Tipo.EMPATE
                : ResultadoJuego.Tipo.PIERDE;
        resultado = new ResultadoJuego(tipo, pago, casilla.mensaje());
        terminada = true;
    }

    @Override
    public EstadoJuego getEstado() {
        if (apuesta == null) {
            throw new IllegalStateException("Aún no se ha iniciado ninguna ronda");
        }
        List<Map<String, Object>> casillas = new ArrayList<>();
        for (Casilla c : RUEDA) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("etiqueta", c.etiqueta());
            m.put("porcentaje", c.porcentaje());
            casillas.add(m);
        }
        Map<String, Object> datos = new LinkedHashMap<>();
        datos.put("casillas", casillas);

        String texto;
        if (indice >= 0) {
            datos.put("casilla", indice);
            texto = "La rueda cayó en: " + RUEDA[indice].etiqueta();
        } else {
            texto = "Listo para girar la rueda.";
        }
        List<String> acciones = terminada ? List.of() : List.of(GIRAR);
        return new EstadoJuego(terminada, acciones, texto, datos, terminada ? resultado : null);
    }
}
