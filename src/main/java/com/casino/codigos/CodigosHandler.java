package com.casino.codigos;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpHandler;

import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Ruta POST /api/codigos con cuerpo {"codigo":"GOLD"}.
 *   200 -> {"valido":true,"monto":10000,"mensaje":"..."}
 *   400 -> {"error":"Ese código no es válido."}
 * Es independiente de ApiHandler: se registra como una ruta más del servidor (ver Servidor.java).
 */
public class CodigosHandler implements HttpHandler {
    /** Mientras no haya cuentas, todo el casino tiene un único jugador. */
    private static final String JUGADOR_UNICO = "jugador-unico";
    private static final Pattern CODIGO = Pattern.compile("\"codigo\"\\s*:\\s*\"([^\"\\\\]*)\"");

    private final CanjeadorCodigos canjeador;

    public CodigosHandler(CanjeadorCodigos canjeador) {
        this.canjeador = canjeador;
    }

    @Override
    public void handle(HttpExchange intercambio) throws IOException {
        try {
            if (!"POST".equalsIgnoreCase(intercambio.getRequestMethod())) {
                enviar(intercambio, 405, "{\"error\":\"Usa POST.\"}");
                return;
            }
            String tipo = intercambio.getRequestHeaders().getFirst("Content-Type");
            if (tipo == null || !tipo.toLowerCase().startsWith("application/json")) {
                enviar(intercambio, 415, "{\"error\":\"Content-Type debe ser application/json\"}");   // frena peticiones de otras webs
                return;
            }
            String cuerpo = new String(intercambio.getRequestBody().readNBytes(4096), StandardCharsets.UTF_8);
            Matcher m = CODIGO.matcher(cuerpo);
            String codigo = m.find() ? m.group(1) : "";

            CanjeadorCodigos.Resultado r = canjeador.canjear(JUGADOR_UNICO, codigo);
            if (r.valido()) {
                enviar(intercambio, 200, "{\"valido\":true,\"monto\":" + r.monto()
                        + ",\"mensaje\":\"" + escapar(r.mensaje()) + "\"}");
            } else {
                enviar(intercambio, 400, "{\"error\":\"" + escapar(r.mensaje()) + "\"}");
            }
        } catch (RuntimeException e) {
            enviar(intercambio, 500, "{\"error\":\"No se pudo canjear el código.\"}");
        }
    }

    private static String escapar(String texto) {
        return texto.replace("\\", "\\\\").replace("\"", "\\\"");
    }

    private static void enviar(HttpExchange intercambio, int estado, String json) throws IOException {
        byte[] bytes = json.getBytes(StandardCharsets.UTF_8);
        intercambio.getResponseHeaders().set("Content-Type", "application/json; charset=utf-8");
        intercambio.getResponseHeaders().set("Cache-Control", "no-store");
        intercambio.sendResponseHeaders(estado, bytes.length);
        try (OutputStream salida = intercambio.getResponseBody()) {
            salida.write(bytes);
        }
    }
}
