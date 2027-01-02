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
 * Un logro secreto sin conseguir va sin nombre ni progreso, con "secreto": true.
 * POST /api/logros/caricias {"cuantas":3} -> suma caricias al zorro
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
            if (ex.getRequestURI().getPath().equals("/api/logros/caricias")) {
                acariciar(ex);
                return;
            }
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
                if (e.logro().secreto() && !e.desbloqueado()) {
                    m.putAll(Map.of("nombre", "Logro secreto", "descripcion", "Tendrás que descubrirlo. Pista: a alguien de la casa le gusta que le hagan caso.",
                            "objetivo", 1, "unidad", "", "progreso", 0, "secreto", true));
                }
                if (e.desbloqueado()) hechos++;
                lista.add(m);
            }
            Map<String, Object> cuerpo = new LinkedHashMap<>();
            cuerpo.put("desbloqueados", hechos);
            cuerpo.put("total", lista.size());
            cuerpo.put("logros", lista);
            responder(ex, 200, cuerpo);
        } catch (IllegalArgumentException e) {
            responder(ex, 400, Map.of("error", String.valueOf(e.getMessage())));
        } catch (RuntimeException e) {
            e.printStackTrace();
            responder(ex, 500, Map.of("error", "No se pudieron leer los logros."));
        } finally {
            ex.close();
        }
    }

    private void acariciar(HttpExchange ex) throws IOException {
        if (!"POST".equals(ex.getRequestMethod())) {
            responder(ex, 405, Map.of("error", "Usa POST."));
            return;
        }
        Object cuerpo = Json.leer(new String(ex.getRequestBody().readNBytes(1_000), StandardCharsets.UTF_8));
        int cuantas = cuerpo instanceof Map<?, ?> m && m.get("cuantas") instanceof Number n ? n.intValue() : 0;
        responder(ex, 200, Map.of("caricias", logros.acariciar(jugadorId, cuantas)));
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
