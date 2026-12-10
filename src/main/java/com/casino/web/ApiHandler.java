package com.casino.web;

import com.casino.config.ConfiguracionCasino;
import com.casino.juegos.Accion;
import com.casino.juegos.RegistroJuegos;
import com.casino.modelo.Jugador;
import com.casino.servicios.ApuestaService;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpHandler;

import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * API del casino (todo bajo /api). Solo traduce HTTP/JSON a llamadas a ApuestaService.
 *   GET  /api/jugador                  datos y saldo del jugador
 *   GET  /api/juegos                   lista de juegos
 *   POST /api/rondas                   {"juego":"blackjack","monto":100}
 *   GET  /api/rondas/{id}              estado de una ronda
 *   POST /api/rondas/{id}/accion       {"accion":"pedir","parametros":{}}
 */
class ApiHandler implements HttpHandler {
    private static final int MAX_CUERPO = 10_000;

    private final Jugador jugador;
    private final RegistroJuegos registro;
    private final ApuestaService servicio;

    ApiHandler(Jugador jugador, RegistroJuegos registro, ApuestaService servicio) {
        this.jugador = jugador;
        this.registro = registro;
        this.servicio = servicio;
    }

    private static class ErrorHttp extends RuntimeException {
        private static final long serialVersionUID = 1L;
        final int codigo;
        ErrorHttp(int codigo, String mensaje) { super(mensaje); this.codigo = codigo; }
    }

    @Override
    public void handle(HttpExchange ex) throws IOException {
        try {
            String metodo = ex.getRequestMethod();
            String[] p = ex.getRequestURI().getPath().replaceAll("^/+|/+$", "").split("/");

            if (p.length == 2 && p[1].equals("jugador")) {
                exigir(metodo, "GET");
                responder(ex, 200, datosJugador());
            } else if (p.length == 2 && p[1].equals("juegos")) {
                exigir(metodo, "GET");
                responder(ex, 200, registro.catalogo());
            } else if (p.length == 2 && p[1].equals("rondas")) {
                exigir(metodo, "POST");
                Map<String, Object> c = leerCuerpo(ex);
                if (!(c.get("juego") instanceof String juego)) throw new ErrorHttp(400, "Falta el campo 'juego'");
                if (!(c.get("monto") instanceof Long monto)) throw new ErrorHttp(400, "'monto' debe ser un número entero");
                responder(ex, 200, servicio.iniciarRonda(jugador, juego, monto));
            } else if (p.length == 3 && p[1].equals("rondas")) {
                exigir(metodo, "GET");
                responder(ex, 200, servicio.consultarRonda(jugador, p[2]));
            } else if (p.length == 4 && p[1].equals("rondas") && p[3].equals("accion")) {
                exigir(metodo, "POST");
                Map<String, Object> c = leerCuerpo(ex);
                if (!(c.get("accion") instanceof String nombre)) throw new ErrorHttp(400, "Falta el campo 'accion'");
                Map<String, Object> params = new LinkedHashMap<>();
                if (c.get("parametros") instanceof Map<?, ?> m) {
                    for (Map.Entry<?, ?> e : m.entrySet()) {
                        if (e.getValue() != null) params.put(String.valueOf(e.getKey()), e.getValue());
                    }
                }
                responder(ex, 200, servicio.ejecutarAccion(jugador, p[2], Accion.de(nombre, params)));
            } else {
                throw new ErrorHttp(404, "No existe esa ruta");
            }
        } catch (ErrorHttp e) {
            responder(ex, e.codigo, Map.of("error", e.getMessage()));
        } catch (IllegalArgumentException | IllegalStateException e) {
            responder(ex, 400, Map.of("error", String.valueOf(e.getMessage())));
        } catch (Exception e) {
            e.printStackTrace();
            responder(ex, 500, Map.of("error", "Error interno del servidor"));
        } finally {
            ex.close();
        }
    }

    private Map<String, Object> datosJugador() {
        Map<String, Object> d = new LinkedHashMap<>();
        d.put("nombre", jugador.getNombre());
        d.put("rol", jugador.getRol());
        d.put("ilimitado", jugador.getBilletera().isIlimitada());
        d.put("saldo", jugador.getBilletera().getSaldo());
        d.put("moneda", ConfiguracionCasino.NOMBRE_MONEDA);
        d.put("apuestaMinima", ConfiguracionCasino.APUESTA_MINIMA);
        d.put("apuestaMaxima", ConfiguracionCasino.APUESTA_MAXIMA);
        return d;
    }

    private static void exigir(String metodo, String esperado) {
        if (!esperado.equals(metodo)) throw new ErrorHttp(405, "Método no permitido (usa " + esperado + ")");
    }

    @SuppressWarnings("unchecked")
    private static Map<String, Object> leerCuerpo(HttpExchange ex) throws IOException {
        // Exigir JSON obliga al navegador a pedir permiso (CORS) si la petición viene de otra web.
        String tipo = ex.getRequestHeaders().getFirst("Content-Type");
        if (tipo == null || !tipo.toLowerCase().startsWith("application/json")) {
            throw new ErrorHttp(415, "Content-Type debe ser application/json");
        }
        byte[] bytes = ex.getRequestBody().readNBytes(MAX_CUERPO + 1);
        if (bytes.length > MAX_CUERPO) throw new ErrorHttp(413, "Cuerpo demasiado grande");
        Object json = Json.leer(new String(bytes, StandardCharsets.UTF_8));
        if (!(json instanceof Map)) throw new ErrorHttp(400, "Se esperaba un objeto JSON");
        return (Map<String, Object>) json;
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
