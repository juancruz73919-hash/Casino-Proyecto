package com.casino.mejoras;

import com.casino.guardado.Datos;
import com.casino.guardado.Guardable;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.LongConsumer;
import java.util.function.LongSupplier;

/**
 * El árbol de mejoras: gastas chelines y consigues ventajas para siempre. Tiene cuatro ramas de cuatro
 * pisos; cada piso se abre al tener al menos un nivel en el de abajo.
 *
 * Aquí están los precios y los textos. Lo que HACE cada mejora está donde se usa:
 * fiebre, cofres, racha, doble y triple en RecompensasService; piedad y suerte en GachaService;
 * maestría en MaestriasService y festivales en FestivalService. Todos preguntan con nivel(id).
 */
public class MejorasService implements Guardable {
    public static final String FIEBRE_TIEMPO = "fiebre_tiempo", FIEBRE_MULTI = "fiebre_multi",
            FIEBRE_CARGA = "fiebre_carga", FIEBRE_TOPE = "fiebre_tope";
    public static final String COFRE = "cofre", PIEDAD_SR = "piedad_sr", PIEDAD_SSR = "piedad_ssr", SUERTE = "suerte";
    public static final String ESCUDO = "escudo", TRIPLE = "triple", MESA_ALTA = "mesa_alta", RED = "red";
    public static final String EXPERIENCIA = "experiencia", OFICIO = "oficio",
            FESTIVAL_TIEMPO = "festival_tiempo", FESTIVAL_MULTI = "festival_multi";

    private static final List<Mejora> CATALOGO = List.of(
            new Mejora(FIEBRE_TIEMPO, "fiebre", 1, "Fiebre larga", "El modo fiebre dura más tiempo.",
                    List.of(3_000L, 8_000L, 20_000L, 50_000L), List.of("60 s", "75 s", "90 s", "105 s", "120 s")),
            new Mejora(FIEBRE_MULTI, "fiebre", 2, "Fiebre intensa", "Lo que ganas durante la fiebre se multiplica más.",
                    List.of(10_000L, 35_000L, 120_000L), List.of("×2", "×2,5", "×3", "×4")),
            new Mejora(FIEBRE_CARGA, "fiebre", 3, "Sangre caliente", "La barra de fiebre se llena más rápido.",
                    List.of(8_000L, 25_000L, 60_000L), List.of("+0 %", "+20 %", "+40 %", "+60 %")),
            new Mejora(FIEBRE_TOPE, "fiebre", 4, "Sin freno", "Sube el máximo de chelines que regala cada fiebre.",
                    List.of(40_000L, 120_000L), List.of("×1", "×2", "×3")),

            new Mejora(COFRE, "suerte", 1, "Cofres repletos", "Los cofres traen más chelines.",
                    List.of(3_000L, 10_000L, 30_000L), List.of("+0 %", "+25 %", "+50 %", "+100 %")),
            new Mejora(PIEDAD_SR, "suerte", 2, "Luna creciente", "La carta épica asegurada del gacha llega antes.",
                    List.of(6_000L, 18_000L, 45_000L), List.of("cada 10", "cada 9", "cada 8", "cada 7")),
            new Mejora(PIEDAD_SSR, "suerte", 3, "Luna llena", "La carta especial asegurada del gacha llega antes.",
                    List.of(15_000L, 45_000L, 110_000L), List.of("cada 40", "cada 35", "cada 30", "cada 25")),
            new Mejora(SUERTE, "suerte", 4, "Buena estrella", "Más probabilidad de carta especial (SSR) en cada tirada.",
                    List.of(40_000L, 90_000L, 200_000L), List.of("3 %", "4 %", "5 %", "6 %")),

            new Mejora(ESCUDO, "riesgo", 1, "Racha terca", "Al perder, la racha baja a la mitad en vez de apagarse.",
                    List.of(5_000L), List.of("se apaga", "la mitad")),
            new Mejora(TRIPLE, "riesgo", 2, "Triple o nada", "Después de ganar puedes elegir una de tres cartas: una triplica el premio. Con ella se acaban las apuestas de esa ronda.",
                    List.of(25_000L), List.of("cerrado", "abierto")),
            new Mejora(MESA_ALTA, "riesgo", 3, "Mesa alta", "Puedes arriesgar premios más grandes en el doble y el triple.",
                    List.of(30_000L, 90_000L), List.of("100.000", "250.000", "1 millón")),
            new Mejora(RED, "riesgo", 4, "Red de seguridad", "Si pierdes un doble o un triple recuperas una parte, hasta 20.000 chelines.",
                    List.of(60_000L, 150_000L), List.of("0 %", "10 %", "20 %")),

            new Mejora(EXPERIENCIA, "oficio", 1, "Buen maestro", "Ganas más EXP en cada partida.",
                    List.of(3_000L, 9_000L, 25_000L), List.of("+0 %", "+10 %", "+20 %", "+30 %")),
            new Mejora(OFICIO, "oficio", 2, "Manos expertas", "La maestría de cada mesa sube más rápido.",
                    List.of(8_000L, 24_000L), List.of("+0 %", "+25 %", "+50 %")),
            new Mejora(FESTIVAL_TIEMPO, "oficio", 3, "Más faroles", "Los festivales de las mesas duran más.",
                    List.of(10_000L, 30_000L, 70_000L), List.of("4 min", "5 min", "6 min", "7 min")),
            new Mejora(FESTIVAL_MULTI, "oficio", 4, "Gran festival", "Se suma al multiplicador de todos los festivales.",
                    List.of(50_000L, 140_000L), List.of("+0", "+0,25", "+0,5")));

    private final LongSupplier saldo;
    private final LongConsumer cobrador;
    private final Map<String, Integer> niveles = new HashMap<>();

    public MejorasService(LongSupplier saldo, LongConsumer cobrador) {
        this.saldo = saldo;
        this.cobrador = cobrador;
    }

    /** Nivel comprado de una mejora (0 = todavía no). */
    public synchronized int nivel(String id) {
        return niveles.getOrDefault(id, 0);
    }

    /** Suma de todos los niveles comprados. */
    public synchronized long compradas() {
        return niveles.values().stream().mapToInt(Integer::intValue).sum();
    }

    /** Cuántas mejoras podrías comprar ahora mismo. */
    public synchronized int alcanzables() {
        return (int) CATALOGO.stream().filter(m -> abierta(m) && nivel(m.id()) < m.maximo()
                && m.costos().get(nivel(m.id())) <= saldo.getAsLong()).count();
    }

    private Mejora anterior(Mejora m) {
        return CATALOGO.stream().filter(x -> x.rama().equals(m.rama()) && x.piso() == m.piso() - 1).findFirst().orElse(null);
    }

    private boolean abierta(Mejora m) {
        Mejora previa = anterior(m);
        return previa == null || nivel(previa.id()) > 0;
    }

    public synchronized Map<String, Object> comprar(String id) {
        Mejora m = CATALOGO.stream().filter(x -> x.id().equals(id)).findFirst()
                .orElseThrow(() -> new IllegalArgumentException("Esa mejora no existe."));
        int actual = nivel(id);
        if (actual >= m.maximo()) throw new IllegalStateException(m.nombre() + " ya está al máximo.");
        if (!abierta(m)) throw new IllegalStateException("Primero mejora " + anterior(m).nombre() + ".");
        long costo = m.costos().get(actual);
        if (saldo.getAsLong() < costo) throw new IllegalStateException("No te alcanza: " + m.nombre() + " cuesta más de lo que tienes.");
        cobrador.accept(costo);
        niveles.put(id, actual + 1);
        return estado();
    }

    public synchronized Map<String, Object> estado() {
        List<Map<String, Object>> lista = new ArrayList<>();
        int total = 0;
        for (Mejora m : CATALOGO) {
            int n = nivel(m.id());
            total += m.maximo();
            Map<String, Object> d = new LinkedHashMap<>();
            d.put("id", m.id());
            d.put("rama", m.rama());
            d.put("piso", m.piso());
            d.put("nombre", m.nombre());
            d.put("descripcion", m.descripcion());
            d.put("nivel", n);
            d.put("maximo", m.maximo());
            d.put("valor", m.valores().get(n));
            d.put("siguiente", n < m.maximo() ? m.valores().get(n + 1) : null);
            d.put("costo", n < m.maximo() ? m.costos().get(n) : null);
            d.put("abierta", abierta(m));
            d.put("requiere", anterior(m) == null ? null : anterior(m).nombre());
            lista.add(d);
        }
        Map<String, Object> d = new LinkedHashMap<>();
        d.put("saldo", saldo.getAsLong());
        d.put("compradas", compradas());
        d.put("total", total);
        d.put("mejoras", lista);
        return d;
    }

    @Override
    public String clave() { return "mejoras"; }

    @Override
    public synchronized Map<String, Object> exportar() { return new LinkedHashMap<>(niveles); }

    @Override
    public synchronized void importar(Map<String, Object> datos) {
        niveles.clear();
        for (Mejora m : CATALOGO) {
            int n = Math.min(m.maximo(), Datos.entero(datos, m.id(), 0));
            if (n > 0) niveles.put(m.id(), n);
        }
    }
}
