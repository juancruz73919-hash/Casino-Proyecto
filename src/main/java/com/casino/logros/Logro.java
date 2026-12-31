package com.casino.logros;

/**
 * Un logro: algo que se consigue al cumplir una condición.
 *
 * @param metrica  qué se mide: "ganado" (suma de lo que ganas en todas las partidas)
 *                 o "victorias:<juego>" (partidas ganadas en un juego, ej. "victorias:dados")
 * @param objetivo el valor de la métrica que hay que alcanzar
 * @param unidad   cómo se muestra el progreso ("chelines", "victorias"...)
 */
public record Logro(String id, String nombre, String descripcion, String metrica, long objetivo, String unidad) {}
