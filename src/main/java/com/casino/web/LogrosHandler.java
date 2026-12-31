package com.casino.web;

import com.casino.logros.LogrosService;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpHandler;

import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * GET /api/logros -> {"desbloqueados":1,"total":3,"logros":[{"id":...,"nombre":...,"objetivo":30000,
 *                     "unidad":"chelines","progreso":12000,"desbloqueado":false}, ...]}
 * Se registra en Servidor.java, aparte de ApiHandler. El progreso se devuelve sin pasar del objetivo.
 */
class LogrosHandler implements HttpHandler {
    private final LogrosService logros;
    private final String jugadorId;

    LogrosHandler(LogrosService logros, String jugadorId) {
        this.logros = logros;
        this.jugadorId = jugadorId;
    }

    @Override
    public void handle(HttpExchange ex) throws IOException {
        try {
            if (!"GET".equals(ex.getRequestMethod())) {
                responder(ex, 405, Map.of("error", "Usa GET."));
                return;
            }
            List<Map<String, Object>> lista = new ArrayList<>();
            int hechos = 0;
            for (LogrosService.Estado e : logros.estados(jugadorId)) {
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("id", e.logro().id());
                m.put("nombre", e.logro().nombre());
                m.put("descripcion", e.logro().descripcion());
                m.put("objetivo", e.logro().objetivo());
                m.put("unidad", e.logro().unidad());
                m.put("progreso", Math.min(e.progreso(), e.logro().objetivo()));
                m.put("desbloqueado", e.desbloqueado());
                if (e.desbloqueado()) hechos++;
                lista.add(m);
            }
            Map<String, Object> cuerpo = new LinkedHashMap<>();
            cuerpo.put("desbloqueados", hechos);
            cuerpo.put("total", lista.size());
            cuerpo.put("logros", lista);
            responder(ex, 200, cuerpo);
        } catch (RuntimeException e) {
            e.printStackTrace();
            responder(ex, 500, Map.of("error", "No se pudieron leer los logros."));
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
