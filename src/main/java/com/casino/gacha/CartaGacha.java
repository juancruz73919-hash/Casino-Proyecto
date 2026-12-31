package com.casino.gacha;

/** Una carta coleccionable. Su dibujo está en hanafuda.js, con el mismo id. */
public record CartaGacha(String id, String nombre, Rareza rareza, String mes) {}
