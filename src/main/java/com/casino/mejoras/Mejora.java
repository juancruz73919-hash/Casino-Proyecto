package com.casino.mejoras;

import java.util.List;

/**
 * Una flor del árbol. rama y piso dicen dónde está; costos, lo que vale cada nivel (y cuántos tiene).
 * valores: lo que se lee en la flor en cada nivel, empezando por el nivel 0.
 */
public record Mejora(String id, String rama, int piso, String nombre, String descripcion,
                     List<Long> costos, List<String> valores) {

    public Mejora {
        if (valores.size() != costos.size() + 1) throw new IllegalArgumentException("Faltan valores en " + id);
    }

    public int maximo() { return costos.size(); }
}
