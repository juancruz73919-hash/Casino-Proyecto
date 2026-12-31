package com.casino.guardado;

import java.time.DateTimeException;
import java.time.Instant;
import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Lectura tolerante: si un dato falta o no tiene el tipo esperado, se usa el valor por defecto. */
public final class Datos {
    private Datos() {}

    public static long largo(Map<String, Object> m, String clave, long defecto) {
        Object v = m.get(clave);
        return (v instanceof Long || v instanceof Integer) && ((Number) v).longValue() >= 0 ? ((Number) v).longValue() : defecto;
    }

    public static int entero(Map<String, Object> m, String clave, int defecto) {
        return (int) Math.min(Integer.MAX_VALUE, largo(m, clave, defecto));
    }

    public static String texto(Map<String, Object> m, String clave) {
        return m.get(clave) instanceof String s ? s : "";
    }

    public static List<String> textos(Map<String, Object> m, String clave) {
        return m.get(clave) instanceof List<?> l
                ? l.stream().filter(String.class::isInstance).map(String.class::cast).toList() : List.of();
    }

    public static Map<String, Object> mapa(Object valor) {
        Map<String, Object> r = new LinkedHashMap<>();
        if (valor instanceof Map<?, ?> m) m.forEach((k, v) -> r.put(String.valueOf(k), v));
        return r;
    }

    public static Instant instante(Map<String, Object> m, String clave) {
        try { return Instant.parse(texto(m, clave)); } catch (DateTimeException e) { return null; }
    }

    public static LocalDate fecha(Map<String, Object> m, String clave) {
        try { return LocalDate.parse(texto(m, clave)); } catch (DateTimeException e) { return null; }
    }
}
