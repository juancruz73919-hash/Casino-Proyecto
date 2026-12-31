package com.casino.maestrias;

import com.casino.eventos.EventoRonda;
import com.casino.eventos.ObservadorRondas;
import com.casino.guardado.Datos;
import com.casino.guardado.Guardable;
import com.casino.mejoras.MejorasService;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Consumer;
import java.util.function.ToIntFunction;
import java.util.function.ToLongFunction;

/**
 * Maestría: cada mesa tiene su propio nivel, de 0 a 10, que sube jugando en ella (ganes o pierdas).
 * Cada nivel da un 2 % más en lo que ganas en esa mesa; el extra lo paga RecompensasService.
 */
public class MaestriasService implements ObservadorRondas, Guardable {
    /** Partidas en total que pide cada nivel. */
    private static final int[] PARTIDAS = {0, 5, 15, 30, 50, 80, 120, 180, 260, 360, 500};
    public static final int MAXIMO = PARTIDAS.length - 1;
    public static final int PORCENTAJE_POR_NIVEL = 2;
    public static final long PREMIO_POR_NIVEL = 250;
    private static final int PUNTOS = 100;               // puntos de una partida sin mejoras

    private static final class Mesa {
        long puntos;
        long partidas;
        long victorias;
        long mejor;                                      // el mayor premio cobrado
    }

    private final String jugadorId;
    private final Map<String, String> juegos;            // id -> nombre, en el orden del lobby
    private final ToIntFunction<String> mejora;
    private final ToLongFunction<String> victoriasPrevias;
    private final Consumer<Map<String, Object>> avisar;  // recibe la novedad y abona su premio
    private final Map<String, Mesa> mesas = new LinkedHashMap<>();

    public MaestriasService(String jugadorId, Map<String, String> juegos, ToIntFunction<String> mejora,
                            ToLongFunction<String> victoriasPrevias, Consumer<Map<String, Object>> avisar) {
        this.jugadorId = jugadorId;
        this.juegos = new LinkedHashMap<>(juegos);
        this.mejora = mejora;
        this.victoriasPrevias = victoriasPrevias;
        this.avisar = avisar;
        juegos.keySet().forEach(id -> mesas.put(id, new Mesa()));
    }

    private static int nivelDe(long puntos) {
        int n = 0;
        while (n < MAXIMO && puntos >= (long) PARTIDAS[n + 1] * PUNTOS) n++;
        return n;
    }

    public synchronized int nivel(String juego) {
        Mesa m = mesas.get(juego);
        return m == null ? 0 : nivelDe(m.puntos);
    }

    /** % extra sobre lo que ganas en esa mesa. */
    public int porcentaje(String juego) {
        return nivel(juego) * PORCENTAJE_POR_NIVEL;
    }

    public synchronized long mejorNivel() {
        return juegos.keySet().stream().mapToInt(this::nivel).max().orElse(0);
    }

    public static String rango(int nivel) {
        if (nivel >= MAXIMO) return "Maestro";
        if (nivel >= 7) return "Oro";
        if (nivel >= 4) return "Plata";
        if (nivel >= 1) return "Bronce";
        return "Aprendiz";
    }

    private int puntosPorPartida() {
        return PUNTOS + 25 * mejora.applyAsInt(MejorasService.OFICIO);
    }

    @Override
    public synchronized void alTerminarRonda(EventoRonda e) {
        Mesa m = mesas.get(e.juegoId());
        if (m == null || !jugadorId.equals(e.jugadorId())) return;
        int antes = nivelDe(m.puntos);
        m.puntos += puntosPorPartida();
        m.partidas++;
        if (e.pagado() > e.apostado()) m.victorias++;
        m.mejor = Math.max(m.mejor, e.pagado());
        int ahora = nivelDe(m.puntos);
        if (ahora > antes) {
            Map<String, Object> d = new LinkedHashMap<>();
            d.put("tipo", "maestriaNivel");
            d.put("juego", juegos.get(e.juegoId()));
            d.put("nivel", ahora);
            d.put("rango", rango(ahora));
            d.put("porcentaje", ahora * PORCENTAJE_POR_NIVEL);
            d.put("monto", PREMIO_POR_NIVEL * ahora);
            avisar.accept(d);
        }
    }

    public synchronized Map<String, Object> estado() {
        List<Map<String, Object>> lista = new ArrayList<>();
        int suma = 0;
        for (Map.Entry<String, String> j : juegos.entrySet()) {
            Mesa m = mesas.get(j.getKey());
            int n = nivelDe(m.puntos);
            suma += n;
            long base = (long) PARTIDAS[n] * PUNTOS, meta = n < MAXIMO ? (long) PARTIDAS[n + 1] * PUNTOS : base;
            Map<String, Object> d = new LinkedHashMap<>();
            d.put("juego", j.getKey());
            d.put("nombre", j.getValue());
            d.put("nivel", n);
            d.put("rango", rango(n));
            d.put("porcentaje", n * PORCENTAJE_POR_NIVEL);
            d.put("avance", n < MAXIMO ? m.puntos - base : 1L);
            d.put("meta", n < MAXIMO ? meta - base : 1L);
            d.put("faltan", n < MAXIMO ? (meta - m.puntos + puntosPorPartida() - 1) / puntosPorPartida() : 0L);
            d.put("partidas", m.partidas);
            d.put("victorias", m.victorias);
            d.put("mejor", m.mejor);
            lista.add(d);
        }
        Map<String, Object> d = new LinkedHashMap<>();
        d.put("suma", suma);
        d.put("maximo", MAXIMO);
        d.put("mesas", lista);
        return d;
    }

    @Override
    public String clave() { return "maestrias"; }

    @Override
    public synchronized Map<String, Object> exportar() {
        Map<String, Object> d = new LinkedHashMap<>();
        mesas.forEach((id, m) -> d.put(id, Map.of("puntos", m.puntos, "partidas", m.partidas, "victorias", m.victorias, "mejor", m.mejor)));
        return d;
    }

    /** Una partida de antes de las maestrías empieza con las victorias que ya tenía en cada mesa. */
    @Override
    public synchronized void importar(Map<String, Object> datos) {
        for (String id : juegos.keySet()) {
            Mesa m = new Mesa();
            if (datos.isEmpty()) {
                m.victorias = victoriasPrevias.applyAsLong(id);
                m.partidas = m.victorias;
                m.puntos = m.victorias * PUNTOS;
            } else {
                Map<String, Object> d = Datos.mapa(datos.get(id));
                m.puntos = Datos.largo(d, "puntos", 0);
                m.partidas = Datos.largo(d, "partidas", 0);
                m.victorias = Datos.largo(d, "victorias", 0);
                m.mejor = Datos.largo(d, "mejor", 0);
            }
            mesas.put(id, m);
        }
    }
}
