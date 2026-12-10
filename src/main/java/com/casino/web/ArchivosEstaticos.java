package com.casino.web;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpHandler;

import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.InvalidPathException;
import java.nio.file.Path;
import java.util.Map;

/** Entrega los archivos de la carpeta frontend/. Se leen del disco en cada petición: edita y recarga el navegador. */
class ArchivosEstaticos implements HttpHandler {
    private static final Map<String, String> TIPOS = Map.of(
            "html", "text/html; charset=utf-8",
            "css", "text/css; charset=utf-8",
            "js", "text/javascript; charset=utf-8",
            "json", "application/json; charset=utf-8",
            "svg", "image/svg+xml",
            "png", "image/png",
            "jpg", "image/jpeg",
            "ico", "image/x-icon",
            "webp", "image/webp");

    private final Path raiz;

    ArchivosEstaticos(Path raiz) {
        this.raiz = raiz.toAbsolutePath().normalize();
    }

    @Override
    public void handle(HttpExchange ex) throws IOException {
        try {
            if (!"GET".equals(ex.getRequestMethod())) {
                enviar(ex, 405, "text/plain; charset=utf-8", "Método no permitido".getBytes(StandardCharsets.UTF_8));
                return;
            }
            String ruta = ex.getRequestURI().getPath();
            if (ruta.equals("/")) ruta = "/index.html";
            Path archivo;
            try {
                archivo = raiz.resolve(ruta.substring(1)).normalize();
            } catch (InvalidPathException e) {
                archivo = null;
            }
            // startsWith(raiz) impide salir de la carpeta frontend (ej. /../pom.xml)
            if (archivo == null || !archivo.startsWith(raiz) || !Files.isRegularFile(archivo)) {
                enviar(ex, 404, "text/plain; charset=utf-8", "No encontrado".getBytes(StandardCharsets.UTF_8));
                return;
            }
            String nombre = archivo.getFileName().toString();
            String ext = nombre.contains(".") ? nombre.substring(nombre.lastIndexOf('.') + 1).toLowerCase() : "";
            enviar(ex, 200, TIPOS.getOrDefault(ext, "application/octet-stream"), Files.readAllBytes(archivo));
        } finally {
            ex.close();
        }
    }

    private static void enviar(HttpExchange ex, int codigo, String tipo, byte[] datos) throws IOException {
        ex.getResponseHeaders().set("Content-Type", tipo);
        ex.getResponseHeaders().set("Cache-Control", "no-store");
        ex.sendResponseHeaders(codigo, datos.length);
        try (OutputStream os = ex.getResponseBody()) {
            os.write(datos);
        }
    }
}
