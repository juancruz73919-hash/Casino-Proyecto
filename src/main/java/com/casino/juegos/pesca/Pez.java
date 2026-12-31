package com.casino.juegos.pesca;

/**
 * Lo que puede salir del estanque.
 *
 * @param porcentaje lo que paga, en % de la apuesta (300 = ×3)
 * @param peso       probabilidad relativa (la suma de todos es el total del sorteo)
 * @param minCm      tamaño más pequeño y más grande que puede tener
 */
public record Pez(String id, String nombre, int porcentaje, int peso, int minCm, int maxCm) {}
