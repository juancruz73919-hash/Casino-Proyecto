package com.casino.juegos.tragamonedas;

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
 * Tragamonedas de 3 carretes. Una sola acción: "girar".
 * Tres símbolos iguales pagan según el símbolo; dos cerezas devuelven la apuesta.
 * Con estos pesos el retorno teórico es de ~94% (la casa se queda ~6%).
 */
public class Tragamonedas implements Juego {
    public static final String GIRAR = "girar";

    private enum Simbolo {
        CEREZA("cerezas", 5),
        LIMON("limones", 8),
        CAMPANA("campanas", 15),
        ESTRELLA("estrellas", 40),
        SIETE("sietes", 100);

        final String plural;
        final int pagoTres; // multiplicador del total apostado si salen tres iguales

        Simbolo(String plural, int pagoTres) {
            this.plural = plural;
            this.pagoTres = pagoTres;
        }
    }

    /** Un carrete de 12 posiciones: los símbolos que aparecen más veces salen más seguido. */
    private static final Simbolo[] CARRETE = {
            Simbolo.CEREZA, Simbolo.CEREZA, Simbolo.CEREZA, Simbolo.CEREZA, Simbolo.CEREZA,
            Simbolo.LIMON, Simbolo.LIMON, Simbolo.LIMON,
            Simbolo.CAMPANA, Simbolo.CAMPANA,
            Simbolo.ESTRELLA,
            Simbolo.SIETE
    };

    private final GeneradorAleatorio generador;

    private Apuesta apuesta;
    private boolean terminada = true;
    private ResultadoJuego resultado;
    private Simbolo[] carretes; // null hasta que se gira

    public Tragamonedas(GeneradorAleatorio generador) {
        this.generador = generador;
    }

    @Override
    public String getId() { return "tragamonedas"; }

    @Override
    public String getNombre() { return "Tragamonedas"; }

    @Override
    public void iniciarRonda(Apuesta apuesta) {
        this.apuesta = apuesta;
        this.resultado = null;
        this.carretes = null;
        this.terminada = false;
    }

    @Override
    public void ejecutarAccion(Accion accion) {
        if (terminada) {
            throw new IllegalStateException("No hay una ronda en curso");
        }
        if (!GIRAR.equals(accion.nombre())) {
            throw new IllegalArgumentException("Acción no válida en tragamonedas: " + accion.nombre());
        }
        carretes = new Simbolo[3];
        for (int i = 0; i < carretes.length; i++) {
            carretes[i] = CARRETE[generador.siguienteEntero(CARRETE.length)];
        }

        long monto = apuesta.monto();
        int cerezas = 0;
        for (Simbolo s : carretes) {
            if (s == Simbolo.CEREZA) cerezas++;
        }

        if (carretes[0] == carretes[1] && carretes[1] == carretes[2]) {
            Simbolo s = carretes[0];
            resultado = new ResultadoJuego(ResultadoJuego.Tipo.GANA, monto * s.pagoTres,
                    "¡Tres " + s.plural + "! Pagas ×" + s.pagoTres + ".");
        } else if (cerezas == 2) {
            resultado = new ResultadoJuego(ResultadoJuego.Tipo.EMPATE, monto,
                    "Dos cerezas. Recuperas tu apuesta.");
        } else {
            resultado = new ResultadoJuego(ResultadoJuego.Tipo.PIERDE, 0, "Sin premio. Prueba otra vez.");
        }
        terminada = true;
    }

    @Override
    public EstadoJuego getEstado() {
        if (apuesta == null) {
            throw new IllegalStateException("Aún no se ha iniciado ninguna ronda");
        }
        Map<String, Object> datos = new LinkedHashMap<>();
        datos.put("pagos", tablaPagos());

        String texto;
        if (carretes != null) {
            List<String> nombres = new ArrayList<>();
            for (Simbolo s : carretes) nombres.add(s.name());
            datos.put("carretes", nombres);
            texto = "[" + String.join("] [", nombres) + "]";
        } else {
            texto = "Listo para girar.";
        }
        List<String> acciones = terminada ? List.of() : List.of(GIRAR);
        return new EstadoJuego(terminada, acciones, texto, datos, terminada ? resultado : null);
    }

    /** Tabla de premios para que el frontend la dibuje sin repetir los números. */
    private static List<Map<String, Object>> tablaPagos() {
        List<Map<String, Object>> tabla = new ArrayList<>();
        for (Simbolo s : Simbolo.values()) {
            Map<String, Object> fila = new LinkedHashMap<>();
            fila.put("simbolos", List.of(s.name(), s.name(), s.name()));
            fila.put("paga", s.pagoTres);
            tabla.add(fila);
        }
        Map<String, Object> dos = new LinkedHashMap<>();
        dos.put("simbolos", List.of(Simbolo.CEREZA.name(), Simbolo.CEREZA.name()));
        dos.put("paga", 1);
        tabla.add(dos);
        return tabla;
    }
}
