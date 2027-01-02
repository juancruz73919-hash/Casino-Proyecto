package com.casino.logros;

/**
 * Un logro: algo que se consigue al cumplir una condición.
 *
 * @param metrica  qué se mide: "ganado" (suma de lo que ganas en todas las partidas),
 *                 "partidas", "mesas" (juegos distintos), "mejor" (mayor ganancia de una vez),
 *                 "victorias" o "victorias:<juego>", "multiplo:<juego>" (mayor premio en veces lo
 *                 apostado) o el nombre de una fuente externa (nivel, racha, cartas...)
 * @param objetivo el valor de la métrica que hay que alcanzar
 * @param unidad   cómo se muestra el progreso ("chelines", "victorias"...)
 * @param secreto  true: hasta conseguirlo no se dice cuál es
 */
public record Logro(String id, String nombre, String descripcion, String metrica, long objetivo, String unidad, boolean secreto) {
    public Logro(String id, String nombre, String descripcion, String metrica, long objetivo, String unidad) {
        this(id, nombre, descripcion, metrica, objetivo, unidad, false);
    }
}
