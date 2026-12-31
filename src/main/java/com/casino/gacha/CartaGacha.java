package com.casino.gacha;

/** Una carta coleccionable. Su dibujo está en hanafuda.js o en cartas.js, con el mismo id. */
public record CartaGacha(String id, String nombre, Rareza rareza, String serie, String mes) {}
