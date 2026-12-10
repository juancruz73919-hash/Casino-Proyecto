package com.casino.web;

import com.casino.aleatorio.GeneradorReal;
import com.casino.juegos.JuegosDisponibles;
import com.casino.juegos.RegistroJuegos;
import com.casino.modelo.Jugador;
import com.casino.modelo.Rol;
import com.casino.servicios.ApuestaService;
import com.sun.net.httpserver.HttpServer;

import java.io.IOException;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.concurrent.Executors;

/**
 * Arranca el casino web. Ejecutar esta clase y abrir http://localhost:8080
 * Opcional: primer argumento = carpeta del frontend, segundo = puerto.
 */
public class Servidor {
    // Versión 1.0.0: un jugador fijo. Cambiar a Rol.JUGADOR para probar con saldo real.
    private static final Rol ROL_JUGADOR = Rol.ADMIN;

    public static void main(String[] args) throws IOException {
        int puerto = args.length > 1 ? Integer.parseInt(args[1]) : 8080;
        Path frontend = args.length > 0 ? Path.of(args[0]) : buscarFrontend();
        if (frontend == null || !Files.isDirectory(frontend)) {
            System.err.println("No encuentro la carpeta 'frontend'. Ejecuta desde la raíz del proyecto o pásala como primer argumento.");
            System.exit(1);
        }

        Jugador jugador = new Jugador(1, "Jugador", ROL_JUGADOR);
        RegistroJuegos registro = JuegosDisponibles.crear(new GeneradorReal());
        ApuestaService servicio = new ApuestaService(registro);

        // Solo escucha en esta computadora (localhost), no en la red.
        HttpServer http = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), puerto), 0);
        http.createContext("/api", new ApiHandler(jugador, registro, servicio));
        http.createContext("/", new ArchivosEstaticos(frontend));
        http.setExecutor(Executors.newFixedThreadPool(8));
        http.start();
        System.out.println("Casino listo en http://localhost:" + puerto + "  (frontend: " + frontend.toAbsolutePath() + ")");
    }

    /** Busca frontend/ en la carpeta actual y en las de arriba. */
    private static Path buscarFrontend() {
        Path p = Path.of("").toAbsolutePath();
        for (int i = 0; i < 5 && p != null; i++, p = p.getParent()) {
            if (Files.isDirectory(p.resolve("frontend"))) return p.resolve("frontend");
        }
        return null;
    }
}
