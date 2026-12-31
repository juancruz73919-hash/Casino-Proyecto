package com.casino.web;

import com.casino.tienda.Articulo;
import com.casino.tienda.TiendaService;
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
 * Rutas de la tienda (se registran en Servidor.java, aparte de ApiHandler):
 *   GET  /api/tienda           {"saldo":1000,"articulos":[{"id":...,"nombre":...,"precio":...,"comprado":false}]}
 *   POST /api/tienda/comprar   {"articulo":"cartas_moradas"}  ->  {"valido":true,"saldo":...,"articulo":"..."}
 *   POST /api/tienda/usar      {"articulo":"cartas_moradas","puesto":true}
 * Va en el paquete web para poder usar su convertidor de JSON (Json es privado del paquete).
 */
class TiendaHandler implements HttpHandler {
    /** Mientras no haya cuentas, todo el casino tiene un único jugador. */
    private static final String JUGADOR_UNICO = "jugador-unico";
    private static final int MAX_CUERPO = 4096;

    private final TiendaService tienda;
    private final LongSupplier saldo;

    TiendaHandler(TiendaService tienda, LongSupplier saldo) {
        this.tienda = tienda;
        this.saldo = saldo;
    }

    @Override
    public void handle(HttpExchange ex) throws IOException {
        try {
            String metodo = ex.getRequestMethod();
            String ruta = ex.getRequestURI().getPath().replaceAll("/+$", "");

            if (ruta.equals("/api/tienda")) {
                if (!"GET".equals(metodo)) { error(ex, 405, "Usa GET."); return; }
                responder(ex, 200, listado());
            } else if (ruta.equals("/api/tienda/comprar") || ruta.equals("/api/tienda/usar")) {
                if (!"POST".equals(metodo)) { error(ex, 405, "Usa POST."); return; }
                String tipo = ex.getRequestHeaders().getFirst("Content-Type");
                if (tipo == null || !tipo.toLowerCase().startsWith("application/json")) {
                    error(ex, 415, "Content-Type debe ser application/json");   // frena peticiones de otras webs
                    return;
                }
                String cuerpo = new String(ex.getRequestBody().readNBytes(MAX_CUERPO), StandardCharsets.UTF_8);
                Object json = Json.leer(cuerpo);
                String id = json instanceof Map<?, ?> m && m.get("articulo") instanceof String s ? s : "";

                if (ruta.endsWith("/usar")) {
                    boolean puesto = json instanceof Map<?, ?> m && Boolean.TRUE.equals(m.get("puesto"));
                    tienda.usar(JUGADOR_UNICO, id, puesto);
                    responder(ex, 200, listado());
                    return;
                }
                TiendaService.Resultado r = tienda.comprar(JUGADOR_UNICO, id);
                if (!r.valido()) { error(ex, 400, r.mensaje()); return; }
                Map<String, Object> ok = new LinkedHashMap<>();
                ok.put("valido", true);
                ok.put("articulo", r.articulo().id());
                ok.put("mensaje", r.mensaje());
                ok.put("saldo", saldo.getAsLong());
                responder(ex, 200, ok);
            } else {
                error(ex, 404, "No existe esa ruta");
            }
        } catch (IllegalArgumentException e) {            // JSON mal formado
            error(ex, 400, String.valueOf(e.getMessage()));
        } catch (RuntimeException e) {
            e.printStackTrace();
            error(ex, 500, "No se pudo completar la operación.");
        } finally {
            ex.close();
        }
    }

    private Map<String, Object> listado() {
        List<Map<String, Object>> articulos = new ArrayList<>();
        for (Articulo a : tienda.catalogo()) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", a.id());
            m.put("nombre", a.nombre());
            m.put("categoria", a.categoria());
            m.put("descripcion", a.descripcion());
            m.put("precio", a.precio());
            m.put("comprado", tienda.tiene(JUGADOR_UNICO, a.id()));
            m.put("puesto", tienda.lleva(JUGADOR_UNICO, a.id()));
            articulos.add(m);
        }
        Map<String, Object> cuerpo = new LinkedHashMap<>();
        cuerpo.put("saldo", saldo.getAsLong());
        cuerpo.put("articulos", articulos);
        return cuerpo;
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
