package com.casino.juegos;

import com.casino.modelo.ResultadoJuego;

import java.util.List;
import java.util.Map;

/**
 * Foto del juego en un momento dado. Se convierte directo a JSON para el frontend.
 *
 * @param terminada          true cuando la ronda ya acabó
 * @param accionesDisponibles acciones que el jugador puede enviar ahora (vacío si terminó)
 * @param texto              descripción legible (la usa la consola)
 * @param datos              datos propios de cada juego (cartas, dados, números...)
 * @param resultado          solo tiene valor cuando terminada == true
 */
public record EstadoJuego(
        boolean terminada,
        List<String> accionesDisponibles,
        String texto,
        Map<String, Object> datos,
        ResultadoJuego resultado) {
}
