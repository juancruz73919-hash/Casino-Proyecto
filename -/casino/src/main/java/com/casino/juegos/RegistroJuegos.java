package com.casino.juegos;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Supplier;

/**
 * Catálogo de juegos. Guarda "cómo crear" cada juego (una fábrica), no una instancia,
 * para que cada ronda reciba un juego nuevo y dos jugadores nunca compartan estado.
 */
public class RegistroJuegos {

    public record InfoJuego(String id, String nombre) {}

    private final Map<String, Supplier<Juego>> fabricas = new LinkedHashMap<>();
    private final Map<String, InfoJuego> catalogo = new LinkedHashMap<>();

    public void registrar(Supplier<Juego> fabrica) {
        Juego muestra = fabrica.get(); // solo para leer id y nombre
        if (fabricas.containsKey(muestra.getId())) {
            throw new IllegalStateException("Juego duplicado: " + muestra.getId());
        }
        fabricas.put(muestra.getId(), fabrica);
        catalogo.put(muestra.getId(), new InfoJuego(muestra.getId(), muestra.getNombre()));
    }

    public List<InfoJuego> catalogo() {
        return List.copyOf(catalogo.values());
    }

    public Juego crear(String id) {
        Supplier<Juego> fabrica = fabricas.get(id);
        if (fabrica == null) {
            throw new IllegalArgumentException("Juego desconocido: " + id);
        }
        return fabrica.get();
    }
}
