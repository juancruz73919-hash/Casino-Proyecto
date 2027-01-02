package com.casino.web;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpHandler;

import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/**
 * Sabe si queda alguna ventana del casino abierta. Cada página mantiene una conexión a /api/presente
 * (EventSource en app.js) y aquí se le manda un latido cada poco: cuando deja de poder escribirse,
 * es que la ventana se cerró. Lo usa Aplicacion para apagar el programa.
 */
class Presencia implements HttpHandler {
    private static final long LATIDO_MS = 1_000;

    private int ventanas;
    private boolean huboAlguna;
    private long desde = System.nanoTime();      // última vez que cambió el número de ventanas
    private boolean cerrando;

    @Override
    public void handle(HttpExchange ex) throws IOException {
        ex.getResponseHeaders().set("Content-Type", "text/event-stream; charset=utf-8");
        ex.getResponseHeaders().set("Cache-Control", "no-store");
        ex.sendResponseHeaders(200, 0);
        cambiar(1);
        try (OutputStream os = ex.getResponseBody()) {
            byte[] latido = ":\n\n".getBytes(StandardCharsets.UTF_8);
            while (esperar()) {
                os.write(latido);
                os.flush();
            }
        } catch (IOException e) {
            // la ventana se cerró o recargó
        } finally {
            cambiar(-1);
            ex.close();
        }
    }

    private synchronized void cambiar(int cuanto) {
        ventanas += cuanto;
        if (ventanas > 0) huboAlguna = true;
        desde = System.nanoTime();
    }

    private synchronized boolean esperar() {
        try {
            if (!cerrando) wait(LATIDO_MS);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return false;
        }
        return !cerrando;
    }

    synchronized boolean huboAlguna() { return huboAlguna; }

    /** Milisegundos seguidos sin ninguna ventana abierta (0 si hay alguna). */
    synchronized long vacioMs() {
        return ventanas > 0 ? 0 : (System.nanoTime() - desde) / 1_000_000;
    }

    /** Alguien acaba de pedir otra ventana: se le da tiempo a abrirse. */
    synchronized void reiniciarEspera() {
        desde = System.nanoTime();
    }

    synchronized void cerrar() {
        cerrando = true;
        notifyAll();
    }
}
