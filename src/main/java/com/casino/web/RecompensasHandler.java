package com.casino.web;

import com.casino.festival.FestivalService;
import com.casino.mejoras.MejorasService;
import com.casino.recompensas.RecompensasService;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpHandler;

import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Map;

/**
 * Rutas de las recompensas:
 *   GET  /api/recompensas            nivel, racha, cofres, bote, ruleta, rescate, doble o nada y festival
 *   POST /api/recompensas/novedades  lo que pasó desde la última vez
 *   POST /api/recompensas/cofre | ruleta | rescate
 *   POST /api/recompensas/doble      {"color":"rojo"|"negro"}
 *   POST /api/recompensas/triple     {"carta":0|1|2}, si se desbloqueó en el árbol
 *   POST /api/recompensas/fiebre     enciende el modo fiebre (la página lo pide sola al llenarse la barra)
 *   POST /api/recompensas/jefe | jefe/jugar {"sena":"zorro"} | mascara {"mascara":"roja"}
 *   POST /api/recompensas/plantar    quedarse con el premio
 */
class RecompensasHandler implements HttpHandler {
    private static final int MAX_CUERPO = 4096;
    private final RecompensasService recompensas;
    private final FestivalService festival;
    private final MejorasService mejoras;

    RecompensasHandler(RecompensasService recompensas, FestivalService festival, MejorasService mejoras) {
        this.recompensas = recompensas;
        this.festival = festival;
        this.mejoras = mejoras;
    }

    private Map<String, Object> estado() {
        Map<String, Object> d = recompensas.estado();
        d.put("festival", festival.estado());
        d.put("mejorables", mejoras.alcanzables());
        return d;
    }

    @Override
    public void handle(HttpExchange ex) throws IOException {
        try {
            String ruta = ex.getRequestURI().getPath().replaceAll("/+$", "").substring("/api/recompensas".length());
            if (ruta.isEmpty()) {
                if (!"GET".equals(ex.getRequestMethod())) responder(ex, 405, Map.of("error", "Usa GET."));
                else responder(ex, 200, estado());
                return;
            }
            if (!"POST".equals(ex.getRequestMethod())) {
                responder(ex, 405, Map.of("error", "Usa POST."));
                return;
            }
            String tipo = ex.getRequestHeaders().getFirst("Content-Type");
            if (tipo == null || !tipo.toLowerCase().startsWith("application/json")) {
                responder(ex, 415, Map.of("error", "Content-Type debe ser application/json"));   // frena peticiones de otras webs
                return;
            }
            Object cuerpo = Json.leer(new String(ex.getRequestBody().readNBytes(MAX_CUERPO), StandardCharsets.UTF_8));
            switch (ruta) {
                case "/novedades" -> responder(ex, 200, Map.of("novedades", recompensas.recogerNovedades()));
                case "/cofre" -> responder(ex, 200, recompensas.abrirCofre());
                case "/ruleta" -> responder(ex, 200, recompensas.girarDiaria());
                case "/rescate" -> responder(ex, 200, recompensas.rescatar());
                case "/doble" -> responder(ex, 200, recompensas.doblar(texto(cuerpo, "color")));
                case "/triple" -> responder(ex, 200, recompensas.triplicar(cuerpo instanceof Map<?, ?> m && m.get("carta") instanceof Long n && n >= 0 && n < 3 ? n.intValue() : -1));
                case "/fiebre" -> responder(ex, 200, recompensas.encenderFiebre());
                case "/jefe" -> responder(ex, 200, recompensas.retarJefe());
                case "/jefe/jugar" -> responder(ex, 200, recompensas.jugarJefe(texto(cuerpo, "sena")));
                case "/mascara" -> {
                    recompensas.ponerMascara(texto(cuerpo, "mascara"));
                    responder(ex, 200, Map.of("ok", true));
                }
                case "/plantar" -> {
                    recompensas.plantarDoble();
                    responder(ex, 200, Map.of("ok", true));
                }
                default -> responder(ex, 404, Map.of("error", "No existe esa ruta"));
            }
        } catch (IllegalArgumentException | IllegalStateException e) {
            responder(ex, 400, Map.of("error", String.valueOf(e.getMessage())));
        } catch (RuntimeException e) {
            e.printStackTrace();
            responder(ex, 500, Map.of("error", "No se pudo completar la operación."));
        } finally {
            ex.close();
        }
    }

    private static String texto(Object cuerpo, String clave) {
        return cuerpo instanceof Map<?, ?> m && m.get(clave) instanceof String s ? s : "";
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
