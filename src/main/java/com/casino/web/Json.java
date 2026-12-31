package com.casino.web;

import java.lang.reflect.RecordComponent;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Convertidor JSON mínimo (sin librerías). Escribe Map, List, records, enums y números; lee JSON básico. */
public final class Json {
    private Json() {}

    public static String escribir(Object v) {
        StringBuilder sb = new StringBuilder();
        escribir(v, sb, 0);
        return sb.toString();
    }

    private static void escribir(Object v, StringBuilder sb, int prof) {
        if (prof > 30) throw new IllegalStateException("Estructura demasiado profunda");
        if (v == null) {
            sb.append("null");
        } else if (v instanceof String s) {
            cadena(s, sb);
        } else if (v instanceof Boolean || v instanceof Integer || v instanceof Long) {
            sb.append(v);
        } else if (v instanceof Enum<?> e) {
            cadena(e.name(), sb);
        } else if (v instanceof Map<?, ?> m) {
            sb.append('{');
            boolean primero = true;
            for (Map.Entry<?, ?> e : m.entrySet()) {
                if (!primero) sb.append(',');
                primero = false;
                cadena(String.valueOf(e.getKey()), sb);
                sb.append(':');
                escribir(e.getValue(), sb, prof + 1);
            }
            sb.append('}');
        } else if (v instanceof Iterable<?> it) {
            sb.append('[');
            boolean primero = true;
            for (Object x : it) {
                if (!primero) sb.append(',');
                primero = false;
                escribir(x, sb, prof + 1);
            }
            sb.append(']');
        } else if (v.getClass().isRecord()) {
            sb.append('{');
            boolean primero = true;
            for (RecordComponent c : v.getClass().getRecordComponents()) {
                if (!primero) sb.append(',');
                primero = false;
                cadena(c.getName(), sb);
                sb.append(':');
                try {
                    c.getAccessor().setAccessible(true);
                    escribir(c.getAccessor().invoke(v), sb, prof + 1);
                } catch (ReflectiveOperationException e) {
                    throw new IllegalStateException("No se pudo leer " + c.getName(), e);
                }
            }
            sb.append('}');
        } else {
            throw new IllegalStateException("Tipo no soportado en JSON: " + v.getClass().getName());
        }
    }

    private static void cadena(String s, StringBuilder sb) {
        sb.append('"');
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            switch (c) {
                case '"' -> sb.append("\\\"");
                case '\\' -> sb.append("\\\\");
                case '\n' -> sb.append("\\n");
                case '\r' -> sb.append("\\r");
                case '\t' -> sb.append("\\t");
                default -> {
                    if (c < 0x20) sb.append(String.format("\\u%04x", (int) c));
                    else sb.append(c);
                }
            }
        }
        sb.append('"');
    }

    // ---------- lectura ----------
    public static Object leer(String texto) {
        Lector l = new Lector(texto);
        Object v = l.valor(0);
        l.espacios();
        if (l.i < l.t.length()) throw l.error("sobra texto al final");
        return v;
    }

    private static final class Lector {
        final String t;
        int i = 0;

        Lector(String t) { this.t = t; }

        IllegalArgumentException error(String msg) {
            return new IllegalArgumentException("JSON inválido: " + msg + " (posición " + i + ")");
        }

        void espacios() {
            while (i < t.length() && Character.isWhitespace(t.charAt(i))) i++;
        }

        Object valor(int prof) {
            if (prof > 20) throw error("demasiado anidado");
            espacios();
            if (i >= t.length()) throw error("se esperaba un valor");
            char c = t.charAt(i);
            if (c == '{') return objeto(prof);
            if (c == '[') return arreglo(prof);
            if (c == '"') return cadena();
            if (t.startsWith("true", i)) { i += 4; return Boolean.TRUE; }
            if (t.startsWith("false", i)) { i += 5; return Boolean.FALSE; }
            if (t.startsWith("null", i)) { i += 4; return null; }
            return numero();
        }

        Map<String, Object> objeto(int prof) {
            Map<String, Object> m = new LinkedHashMap<>();
            i++;
            espacios();
            if (i < t.length() && t.charAt(i) == '}') { i++; return m; }
            while (true) {
                espacios();
                if (i >= t.length() || t.charAt(i) != '"') throw error("se esperaba un nombre de campo");
                String clave = cadena();
                espacios();
                if (i >= t.length() || t.charAt(i) != ':') throw error("se esperaba ':'");
                i++;
                m.put(clave, valor(prof + 1));
                espacios();
                if (i >= t.length()) throw error("objeto sin cerrar");
                char c = t.charAt(i++);
                if (c == '}') return m;
                if (c != ',') throw error("se esperaba ',' o '}'");
            }
        }

        List<Object> arreglo(int prof) {
            List<Object> l = new ArrayList<>();
            i++;
            espacios();
            if (i < t.length() && t.charAt(i) == ']') { i++; return l; }
            while (true) {
                l.add(valor(prof + 1));
                espacios();
                if (i >= t.length()) throw error("lista sin cerrar");
                char c = t.charAt(i++);
                if (c == ']') return l;
                if (c != ',') throw error("se esperaba ',' o ']'");
            }
        }

        String cadena() {
            StringBuilder sb = new StringBuilder();
            i++; // comilla de apertura
            while (i < t.length()) {
                char c = t.charAt(i++);
                if (c == '"') return sb.toString();
                if (c < 0x20) throw error("carácter de control en texto");
                if (c != '\\') { sb.append(c); continue; }
                if (i >= t.length()) break;
                char e = t.charAt(i++);
                switch (e) {
                    case '"', '\\', '/' -> sb.append(e);
                    case 'b' -> sb.append('\b');
                    case 'f' -> sb.append('\f');
                    case 'n' -> sb.append('\n');
                    case 'r' -> sb.append('\r');
                    case 't' -> sb.append('\t');
                    case 'u' -> {
                        if (i + 4 > t.length()) throw error("escape \\u incompleto");
                        try {
                            sb.append((char) Integer.parseInt(t.substring(i, i + 4), 16));
                        } catch (NumberFormatException ex) {
                            throw error("escape \\u inválido");
                        }
                        i += 4;
                    }
                    default -> throw error("escape desconocido");
                }
            }
            throw error("texto sin cerrar");
        }

        Object numero() {
            int ini = i;
            while (i < t.length() && "+-0123456789.eE".indexOf(t.charAt(i)) >= 0) i++;
            String n = t.substring(ini, i);
            if (n.isEmpty()) throw error("valor no reconocido");
            try {
                if (n.indexOf('.') >= 0 || n.indexOf('e') >= 0 || n.indexOf('E') >= 0) return Double.parseDouble(n);
                return Long.parseLong(n);
            } catch (NumberFormatException e) {
                throw error("número inválido");
            }
        }
    }
}
