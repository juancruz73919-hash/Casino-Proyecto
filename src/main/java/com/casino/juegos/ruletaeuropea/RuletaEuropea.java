package com.casino.juegos.ruletaeuropea;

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
import java.util.Set;
import java.util.function.IntPredicate;

/**
 * Ruleta europea clásica: casillas 0 a 36 (un solo cero). Cada ronda lleva UNA apuesta, y la
 * elección va en el nombre de la acción (así la API no necesita cambios):
 *
 *   pleno_0 ... pleno_36        un número            paga x36
 *   rojo, negro, par, impar,
 *   falta (1-18), pasa (19-36)  apuestas simples     paga x2
 *   docena_1, docena_2, docena_3                     paga x3
 *   columna_1, columna_2, columna_3                  paga x3
 *
 * El 0 pierde en todas las apuestas excepto en pleno_0. Retorno teórico de cualquier apuesta: 97,3%.
 */
public class RuletaEuropea implements Juego {
    /** Orden real de los números en una rueda europea (el frontend la dibuja con esta lista). */
    private static final int[] ORDEN = {
            0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20,
            14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26
    };
    private static final Set<Integer> ROJOS = Set.of(1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36);

    private static final int PAGO_PLENO = 36;
    private static final int PAGO_SIMPLE = 2;
    private static final int PAGO_DOCENA = 3;
    private static final int PAGO_COLUMNA = 3;

    /** Todas las acciones válidas (el frontend dibuja su propia mesa, pero la lista existe por compatibilidad). */
    private static final List<String> ACCIONES = crearAcciones();

    private record Eleccion(String descripcion, int pago, IntPredicate acierta) {}

    private final GeneradorAleatorio generador;

    private Apuesta apuesta;
    private boolean terminada = true;
    private ResultadoJuego resultado;
    private String eleccion;     // acción elegida
    private int numero = -1;     // número que salió (-1 = aún no gira)

    public RuletaEuropea(GeneradorAleatorio generador) {
        this.generador = generador;
    }

    @Override
    public String getId() { return "ruleta_europea"; }

    @Override
    public String getNombre() { return "Ruleta europea"; }

    @Override
    public void iniciarRonda(Apuesta apuesta) {
        this.apuesta = apuesta;
        this.resultado = null;
        this.eleccion = null;
        this.numero = -1;
        this.terminada = false;
    }

    @Override
    public void ejecutarAccion(Accion accion) {
        if (terminada) {
            throw new IllegalStateException("No hay una ronda en curso");
        }
        Eleccion elegida = interpretar(accion.nombre()); // lanza IllegalArgumentException si no es válida
        eleccion = accion.nombre();
        numero = generador.siguienteEntero(37);

        String salio = "Salió el " + numero + " (" + colorDe(numero) + ").";
        if (elegida.acierta().test(numero)) {
            resultado = new ResultadoJuego(ResultadoJuego.Tipo.GANA, apuesta.monto() * elegida.pago(),
                    salio + " Acertaste: " + elegida.descripcion() + " (paga ×" + elegida.pago() + ").");
        } else {
            resultado = new ResultadoJuego(ResultadoJuego.Tipo.PIERDE, 0,
                    salio + " Tu apuesta era: " + elegida.descripcion() + ".");
        }
        terminada = true;
    }

    private static Eleccion interpretar(String nombre) {
        switch (nombre) {
            case "rojo":  return new Eleccion("rojo", PAGO_SIMPLE, n -> n > 0 && ROJOS.contains(n));
            case "negro": return new Eleccion("negro", PAGO_SIMPLE, n -> n > 0 && !ROJOS.contains(n));
            case "par":   return new Eleccion("par", PAGO_SIMPLE, n -> n > 0 && n % 2 == 0);
            case "impar": return new Eleccion("impar", PAGO_SIMPLE, n -> n % 2 == 1);
            case "falta": return new Eleccion("falta (1-18)", PAGO_SIMPLE, n -> n >= 1 && n <= 18);
            case "pasa":  return new Eleccion("pasa (19-36)", PAGO_SIMPLE, n -> n >= 19 && n <= 36);
            default: break;
        }
        int sufijo = numeroTrasGuion(nombre);
        if (nombre.startsWith("pleno_") && sufijo >= 0 && sufijo <= 36) {
            return new Eleccion("el número " + sufijo, PAGO_PLENO, n -> n == sufijo);
        }
        if (nombre.startsWith("docena_") && sufijo >= 1 && sufijo <= 3) {
            int desde = (sufijo - 1) * 12 + 1;
            return new Eleccion("docena " + sufijo + " (" + desde + "-" + (desde + 11) + ")", PAGO_DOCENA,
                    n -> n >= desde && n <= desde + 11);
        }
        if (nombre.startsWith("columna_") && sufijo >= 1 && sufijo <= 3) {
            return new Eleccion("columna " + sufijo, PAGO_COLUMNA, n -> n > 0 && (n - 1) % 3 == sufijo - 1);
        }
        throw new IllegalArgumentException("Apuesta no válida en la ruleta europea: " + nombre);
    }

    private static int numeroTrasGuion(String nombre) {
        int i = nombre.indexOf('_');
        if (i < 0) return -1;
        try {
            return Integer.parseInt(nombre.substring(i + 1));
        } catch (NumberFormatException e) {
            return -1;
        }
    }

    private static String colorDe(int n) {
        return n == 0 ? "verde" : ROJOS.contains(n) ? "rojo" : "negro";
    }

    private static List<String> crearAcciones() {
        List<String> lista = new ArrayList<>();
        for (int n = 0; n <= 36; n++) lista.add("pleno_" + n);
        lista.addAll(List.of("rojo", "negro", "par", "impar", "falta", "pasa",
                "docena_1", "docena_2", "docena_3", "columna_1", "columna_2", "columna_3"));
        return List.copyOf(lista);
    }

    @Override
    public EstadoJuego getEstado() {
        if (apuesta == null) {
            throw new IllegalStateException("Aún no se ha iniciado ninguna ronda");
        }
        List<Integer> orden = new ArrayList<>();
        for (int n : ORDEN) orden.add(n);
        List<Integer> rojos = new ArrayList<>(new java.util.TreeSet<>(ROJOS));

        Map<String, Object> pagos = new LinkedHashMap<>();
        pagos.put("pleno", PAGO_PLENO);
        pagos.put("simple", PAGO_SIMPLE);
        pagos.put("docena", PAGO_DOCENA);
        pagos.put("columna", PAGO_COLUMNA);

        Map<String, Object> datos = new LinkedHashMap<>();
        datos.put("orden", orden);
        datos.put("rojos", rojos);
        datos.put("pagos", pagos);

        String texto;
        if (numero >= 0) {
            datos.put("numero", numero);
            datos.put("color", colorDe(numero));
            datos.put("eleccion", eleccion);
            texto = "Salió el " + numero + " (" + colorDe(numero) + ").";
        } else {
            texto = "Elige tu apuesta y gira la ruleta.";
        }
        return new EstadoJuego(terminada, terminada ? List.of() : ACCIONES, texto, datos, terminada ? resultado : null);
    }
}
