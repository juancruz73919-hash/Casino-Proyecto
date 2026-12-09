package com.casino.cartas;

import java.util.Map;

public record Carta(Palo palo, Valor valor) {

    /** Formato listo para convertir a JSON. */
    public Map<String, Object> aMapa() {
        return Map.of("valor", valor.name(), "palo", palo.name());
    }

    @Override
    public String toString() {
        return valor + " de " + palo;
    }
}
