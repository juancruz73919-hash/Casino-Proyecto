package com.casino.tienda;

/** Algo que se puede comprar en la tienda. El precio va en chelines. */
public record Articulo(String id, String nombre, String categoria, String descripcion, long precio) {}
