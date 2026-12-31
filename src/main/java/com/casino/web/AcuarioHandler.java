package com.casino.web;

import com.casino.juegos.pesca.AcuarioService;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpHandler;

import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Map;

/** GET /api/acuario: las especies del estanque, lo que pagan y lo que ya pescaste. */
class AcuarioHandler implements HttpHandler {
    private final AcuarioService acuario;

    AcuarioHandler(AcuarioService acuario) {
        this.acuario = acuario;
    }

    @Override
    public void handle(HttpExchange ex) throws IOException {
        try {
            boolean ruta = ex.getRequestURI().getPath().replaceAll("/+$", "").equals("/api/acuario");
            if (!ruta) responder(ex, 404, Map.of("error", "No existe esa ruta"));
            else if (!"GET".equals(ex.getRequestMethod())) responder(ex, 405, Map.of("error", "Usa GET."));
            else responder(ex, 200, acuario.estado());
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
