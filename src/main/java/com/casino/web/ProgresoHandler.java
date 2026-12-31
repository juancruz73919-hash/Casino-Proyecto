package com.casino.web;

import com.casino.maestrias.MaestriasService;
import com.casino.mejoras.MejorasService;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpHandler;

import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Map;

/**
 * GET  /api/mejoras           el árbol de mejoras, con lo comprado y lo que cuesta cada cosa
 * POST /api/mejoras/comprar   {"mejora":"fiebre_tiempo"}  ->  el árbol actualizado
 * GET  /api/maestrias         la maestría de cada mesa
 */
class ProgresoHandler implements HttpHandler {
    private final MejorasService mejoras;
    private final MaestriasService maestrias;

    ProgresoHandler(MejorasService mejoras, MaestriasService maestrias) {
        this.mejoras = mejoras;
        this.maestrias = maestrias;
    }

    @Override
    public void handle(HttpExchange ex) throws IOException {
        try {
            String ruta = ex.getRequestURI().getPath().replaceAll("/+$", "");
            boolean comprar = ruta.equals("/api/mejoras/comprar");
            if (!comprar && !ruta.equals("/api/mejoras") && !ruta.equals("/api/maestrias")) {
                responder(ex, 404, Map.of("error", "No existe esa ruta"));
            } else if (!(comprar ? "POST" : "GET").equals(ex.getRequestMethod())) {
                responder(ex, 405, Map.of("error", comprar ? "Usa POST." : "Usa GET."));
            } else if (ruta.equals("/api/maestrias")) {
                responder(ex, 200, maestrias.estado());
            } else if (!comprar) {
                responder(ex, 200, mejoras.estado());
            } else {
                String tipo = ex.getRequestHeaders().getFirst("Content-Type");
                if (tipo == null || !tipo.toLowerCase().startsWith("application/json")) {
                    responder(ex, 415, Map.of("error", "Content-Type debe ser application/json"));   // frena peticiones de otras webs
                    return;
                }
                Object cuerpo = Json.leer(new String(ex.getRequestBody().readNBytes(1024), StandardCharsets.UTF_8));
                String id = cuerpo instanceof Map<?, ?> m && m.get("mejora") instanceof String s ? s : "";
                responder(ex, 200, mejoras.comprar(id));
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
