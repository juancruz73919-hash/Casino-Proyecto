package com.casino.web;

import com.casino.misiones.MisionesService;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpHandler;

import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Map;

/**
 * GET  /api/misiones          las tres de hoy, con su progreso
 * POST /api/misiones/cobrar   {"mision":"jugar_dados"}  ->  {"monto":300,"cofre":false}
 */
class MisionesHandler implements HttpHandler {
    private final MisionesService misiones;

    MisionesHandler(MisionesService misiones) {
        this.misiones = misiones;
    }

    @Override
    public void handle(HttpExchange ex) throws IOException {
        try {
            String ruta = ex.getRequestURI().getPath().replaceAll("/+$", "");
            String metodo = ex.getRequestMethod();
            if (ruta.equals("/api/misiones")) {
                if ("GET".equals(metodo)) responder(ex, 200, misiones.estado());
                else responder(ex, 405, Map.of("error", "Usa GET."));
            } else if (ruta.equals("/api/misiones/cobrar")) {
                String tipo = ex.getRequestHeaders().getFirst("Content-Type");
                if (!"POST".equals(metodo)) {
                    responder(ex, 405, Map.of("error", "Usa POST."));
                } else if (tipo == null || !tipo.toLowerCase().startsWith("application/json")) {
                    responder(ex, 415, Map.of("error", "Content-Type debe ser application/json"));   // frena peticiones de otras webs
                } else {
                    Object cuerpo = Json.leer(new String(ex.getRequestBody().readNBytes(1024), StandardCharsets.UTF_8));
                    String id = cuerpo instanceof Map<?, ?> m && m.get("mision") instanceof String s ? s : "";
                    responder(ex, 200, misiones.cobrar(id));
                }
            } else {
                responder(ex, 404, Map.of("error", "No existe esa ruta"));
            }
        } catch (IllegalArgumentException | IllegalStateException e) {
            responder(ex, 400, Map.of("error", String.valueOf(e.getMessage())));
        } finally {
            ex.close();
        }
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
