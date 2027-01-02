package com.casino.web;

import com.casino.gacha.CartaGacha;
import com.casino.gacha.GachaService;
import com.casino.gacha.Rareza;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpHandler;

import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.LongSupplier;

/**
 * Rutas del gacha (se registran en Servidor.java, aparte de ApiHandler):
 *   GET  /api/gacha           precios, probabilidades, piedad y álbum
 *   POST /api/gacha/tirar     {"veces":1} o {"veces":10}
 *   POST /api/gacha/equipar   {"carta":"luna"} (o "" para volver al dorso normal)
 *   POST /api/gacha/mano      {"cartas":["luna","koi"]} (las que dan su bono: hasta tres)
 */
class GachaHandler implements HttpHandler {
    private static final int MAX_CUERPO = 4096;

    private final GachaService gacha;
    private final String jugadorId;
    private final LongSupplier saldo;

    GachaHandler(GachaService gacha, String jugadorId, LongSupplier saldo) {
        this.gacha = gacha;
        this.jugadorId = jugadorId;
        this.saldo = saldo;
    }

    @Override
    public void handle(HttpExchange ex) throws IOException {
        try {
            String ruta = ex.getRequestURI().getPath().replaceAll("/+$", "");
            switch (ruta) {
                case "/api/gacha" -> {
                    if (!metodo(ex, "GET")) return;
                    responder(ex, 200, estado());
                }
                case "/api/gacha/tirar" -> {
                    if (!metodo(ex, "POST")) return;
                    Map<?, ?> cuerpo = leer(ex);
                    if (cuerpo == null) return;
                    int veces = cuerpo.get("veces") instanceof Long n && (n == 1 || n == 10) ? n.intValue() : 0;
                    responder(ex, 200, tirada(gacha.tirar(jugadorId, veces)));
                }
                case "/api/gacha/equipar" -> {
                    if (!metodo(ex, "POST")) return;
                    Map<?, ?> cuerpo = leer(ex);
                    if (cuerpo == null) return;
                    if (!(cuerpo.get("carta") instanceof String carta)) {
                        error(ex, 400, "Falta el campo 'carta'");
                        return;
                    }
                    gacha.equipar(jugadorId, carta);
                    responder(ex, 200, Map.of("equipada", gacha.equipada(jugadorId)));
                }
                case "/api/gacha/mano" -> {
                    if (!metodo(ex, "POST")) return;
                    Map<?, ?> cuerpo = leer(ex);
                    if (cuerpo == null) return;
                    if (!(cuerpo.get("cartas") instanceof List<?> cartas)) {
                        error(ex, 400, "Falta el campo 'cartas'");
                        return;
                    }
                    gacha.ponerMano(jugadorId, cartas.stream().map(String::valueOf).toList());
                    responder(ex, 200, Map.of("mano", gacha.mano(jugadorId)));
                }
                default -> error(ex, 404, "No existe esa ruta");
            }
        } catch (IllegalArgumentException | IllegalStateException e) {
            error(ex, 400, String.valueOf(e.getMessage()));
        } catch (RuntimeException e) {
            e.printStackTrace();
            error(ex, 500, "No se pudo completar la operación.");
        } finally {
            ex.close();
        }
    }

    private Map<String, Object> estado() {
        List<Map<String, Object>> cartas = new ArrayList<>();
        for (CartaGacha c : gacha.catalogo()) {
            Map<String, Object> m = carta(c);
            m.put("cantidad", gacha.cantidad(jugadorId, c.id()));
            m.put("bono", gacha.bonoCorto(c));
            m.put("bonoTexto", gacha.bonoLargo(c));
            cartas.add(m);
        }
        Map<String, Object> probabilidades = new LinkedHashMap<>();
        for (Rareza r : Rareza.values()) probabilidades.put(r.name(), gacha.probabilidad(r));

        Map<String, Object> d = new LinkedHashMap<>();
        d.put("saldo", saldo.getAsLong());
        d.put("precioUna", GachaService.PRECIO_UNA);
        d.put("precioDiez", GachaService.PRECIO_DIEZ);
        d.put("probabilidades", probabilidades);
        d.put("piedad", piedad());
        d.put("equipada", gacha.equipada(jugadorId));
        d.put("mano", gacha.mano(jugadorId));
        d.put("huecosMano", GachaService.CARTAS_EN_MANO);
        d.put("cartas", cartas);
        return d;
    }

    /** Por rareza: cada cuántas cartas está garantizada y cuántas faltan como mucho. */
    private Map<String, Object> piedad() {
        Map<String, Object> d = new LinkedHashMap<>();
        d.put("SR", Map.of("cada", gacha.garantiaSr(), "faltan", gacha.faltanParaSr(jugadorId)));
        d.put("SSR", Map.of("cada", gacha.garantiaSsr(), "faltan", gacha.faltanParaSsr(jugadorId)));
        return d;
    }

    private Map<String, Object> tirada(GachaService.Tirada t) {
        List<Map<String, Object>> cartas = new ArrayList<>();
        for (GachaService.Salida s : t.cartas()) {
            Map<String, Object> m = carta(s.carta());
            m.put("nueva", s.nueva());
            m.put("devuelve", s.devuelve());
            m.put("piedad", s.piedad());
            cartas.add(m);
        }
        Map<String, Object> d = new LinkedHashMap<>();
        d.put("saldo", saldo.getAsLong());
        d.put("costo", t.costo());
        d.put("devuelto", t.devuelto());
        d.put("piedad", piedad());
        d.put("cartas", cartas);
        return d;
    }

    private static Map<String, Object> carta(CartaGacha c) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", c.id());
        m.put("nombre", c.nombre());
        m.put("rareza", c.rareza());
        m.put("serie", c.serie());
        m.put("mes", c.mes());
        return m;
    }

    private static boolean metodo(HttpExchange ex, String esperado) throws IOException {
        if (esperado.equals(ex.getRequestMethod())) return true;
        error(ex, 405, "Usa " + esperado + ".");
        return false;
    }

    /** Lee el cuerpo JSON. Si no sirve, responde el error y devuelve null. */
    private static Map<?, ?> leer(HttpExchange ex) throws IOException {
        String tipo = ex.getRequestHeaders().getFirst("Content-Type");
        if (tipo == null || !tipo.toLowerCase().startsWith("application/json")) {
            error(ex, 415, "Content-Type debe ser application/json");   // frena peticiones de otras webs
            return null;
        }
        Object json = Json.leer(new String(ex.getRequestBody().readNBytes(MAX_CUERPO), StandardCharsets.UTF_8));
        if (json instanceof Map<?, ?> m) return m;
        error(ex, 400, "Se esperaba un objeto JSON");
        return null;
    }

    private static void error(HttpExchange ex, int codigo, String mensaje) throws IOException {
        responder(ex, codigo, Map.of("error", mensaje));
    }

    private static void responder(HttpExchange ex, int codigo, Object cuerpo) throws IOException {
        byte[] datos = Json.escribir(cuerpo).getBytes(StandardCharsets.UTF_8);
        ex.getResponseHeaders().set("Content-Type", "application/json; charset=utf-8");
        ex.getResponseHeaders().set("Cache-Control", "no-store");
        ex.sendResponseHeaders(codigo, datos.length);
        try (OutputStream os = ex.getResponseBody()) {
            os.write(datos);
        }
    }
}
