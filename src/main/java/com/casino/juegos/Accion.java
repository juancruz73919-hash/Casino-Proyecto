package com.casino.juegos;

import java.util.Map;
import java.util.Objects;

/**
 * Algo que el jugador hace en una ronda: "pedir", "plantarse", "lanzar"...
 * Es un texto + parámetros opcionales, así cada juego define sus propias acciones
 * sin tocar este archivo (ej. ruleta: nombre "apostar", parámetros {"numero": 17}).
 */
public record Accion(String nombre, Map<String, Object> parametros) {
    public Accion {
        Objects.requireNonNull(nombre, "La acción necesita un nombre");
        nombre = nombre.trim().toLowerCase();
        parametros = (parametros == null) ? Map.of() : Map.copyOf(parametros);
    }

    public static Accion de(String nombre) {
        return new Accion(nombre, Map.of());
    }

    public static Accion de(String nombre, Map<String, Object> parametros) {
        return new Accion(nombre, parametros);
    }
}
