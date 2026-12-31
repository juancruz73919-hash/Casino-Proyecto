package com.casino.web;

import com.casino.guardado.GuardadoService;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpHandler;

import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Map;

/**
 * GET  /api/partidas          las tres ranuras y cuál está activa
 * POST /api/partidas/abrir    {"ranura":2}  guarda la actual y abre otra
 * POST /api/partidas/borrar   {"ranura":2}
 */
class PartidasHandler implements HttpHandler {
    private final GuardadoService guardado;

    PartidasHandler(GuardadoService guardado) {
        this.guardado = guardado;
    }

    @Override
    public void handle(HttpExchange ex) throws IOException {
        try {
            String ruta = ex.getRequestURI().getPath().replaceAll("/+$", "");
            if (ruta.equals("/api/partidas") && "GET".equals(ex.getRequestMethod())) {
                responder(ex, 200, guardado.estado());
                return;
            }
            if (!"POST".equals(ex.getRequestMethod())) {
                responder(ex, 405, Map.of("error", "Método no permitido."));
                return;
            }
            String tipo = ex.getRequestHeaders().getFirst("Content-Type");
            if (tipo == null || !tipo.toLowerCase().startsWith("application/json")) {
                responder(ex, 415, Map.of("error", "Content-Type debe ser application/json"));
                return;
            }
            Object cuerpo = Json.leer(new String(ex.getRequestBody().readNBytes(1024), StandardCharsets.UTF_8));
            int n = cuerpo instanceof Map<?, ?> m && m.get("ranura") instanceof Long l && l >= 1 && l <= GuardadoService.RANURAS ? l.intValue() : 0;
            switch (ruta) {
                case "/api/partidas/abrir" -> guardado.cambiar(n);
                case "/api/partidas/borrar" -> guardado.borrar(n);
                default -> {
                    responder(ex, 404, Map.of("error", "No existe esa ruta"));
                    return;
                }
            }
            responder(ex, 200, guardado.estado());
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
