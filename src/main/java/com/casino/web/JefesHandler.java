package com.casino.web;

import com.casino.jefes.CarreraJefes;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpHandler;

import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.function.LongSupplier;

/**
 * La carrera de jefes:
 *   GET  /api/jefes            los cinco jefes, la tabla de combinaciones y tu carrera en marcha (o null)
 *   POST /api/jefes/empezar    {"entrada":1000}
 *   POST /api/jefes/lanzar     {"guardados":[0,2]}   posiciones que no se relanzan
 *   POST /api/jefes/atacar | cubrirse | cobrar | rendirse
 *   POST /api/jefes/seguir     {"ventaja":"fuerza"}
 * Las respuestas traen "sucesos": lo que pasó, en orden, para animarlo.
 */
class JefesHandler implements HttpHandler {
    private final CarreraJefes carrera;
    private final LongSupplier saldo;

    JefesHandler(CarreraJefes carrera, LongSupplier saldo) {
        this.carrera = carrera;
        this.saldo = saldo;
    }

    @Override
    public void handle(HttpExchange ex) throws IOException {
        try {
            String ruta = ex.getRequestURI().getPath().replaceAll("/+$", "").substring("/api/jefes".length());
            if (ruta.isEmpty()) {
                if ("GET".equals(ex.getRequestMethod())) responder(ex, 200, conSaldo(carrera.estado()));
                else responder(ex, 405, Map.of("error", "Usa GET."));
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
            Object json = Json.leer(new String(ex.getRequestBody().readNBytes(1024), StandardCharsets.UTF_8));
            Map<?, ?> cuerpo = json instanceof Map<?, ?> m ? m : Map.of();
            Map<String, Object> r = switch (ruta) {
                case "/empezar" -> carrera.empezar(cuerpo.get("entrada") instanceof Long n ? n : 0);
                case "/lanzar" -> carrera.lanzar(posiciones(cuerpo.get("guardados")));
                case "/atacar" -> carrera.atacar();
                case "/cubrirse" -> carrera.cubrirse();
                case "/seguir" -> carrera.seguir(cuerpo.get("ventaja") instanceof String s ? s : "");
                case "/cobrar" -> carrera.cobrarBotin();
                case "/rendirse" -> carrera.rendirse();
                default -> null;
            };
            if (r == null) responder(ex, 404, Map.of("error", "No existe esa ruta"));
            else responder(ex, 200, conSaldo(r));
        } catch (IllegalArgumentException | IllegalStateException e) {
            responder(ex, 400, Map.of("error", String.valueOf(e.getMessage())));
        } catch (RuntimeException e) {
            e.printStackTrace();
            responder(ex, 500, Map.of("error", "No se pudo completar la operación."));
        } finally {
            ex.close();
        }
    }

    private Map<String, Object> conSaldo(Map<String, Object> d) {
        d.put("saldo", saldo.getAsLong());
        return d;
    }

    private static List<Integer> posiciones(Object valor) {
        if (!(valor instanceof List<?> l)) return List.of();
        return l.stream().filter(x -> x instanceof Long n && n >= 0 && n < 5).map(x -> ((Long) x).intValue()).toList();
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
