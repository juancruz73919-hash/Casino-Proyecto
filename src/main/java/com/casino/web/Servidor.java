package com.casino.web;

import com.casino.aleatorio.GeneradorReal;
import com.casino.codigos.CanjeadorCodigos;
import com.casino.codigos.CodigosHandler;
import com.casino.juegos.JuegosDisponibles;
import com.casino.juegos.RegistroJuegos;
import com.casino.modelo.Jugador;
import com.casino.modelo.Rol;
import com.casino.servicios.ApuestaService;
import com.sun.net.httpserver.HttpServer;

import java.io.IOException;
import java.net.BindException;
import java.net.InetSocketAddress;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.concurrent.Executors;

/**
 * Arranca el casino web. Ejecutar esta clase y abrir http://localhost:8080
 * Opcional: primer argumento = carpeta del frontend, segundo = puerto.
 */
public class Servidor {
    private static final Rol ROL_JUGADOR = Rol.JUGADOR;
    private static final int PUERTO_POR_DEFECTO = 8080;

    public static void main(String[] args) throws IOException {
        int puerto = PUERTO_POR_DEFECTO;
        if (args.length > 1) {
            try {
                puerto = Integer.parseInt(args[1]);
            } catch (NumberFormatException e) {
                throw new IllegalArgumentException("El puerto debe ser un número entero");
            }
            if (puerto < 1 || puerto > 65535) {
                throw new IllegalArgumentException("El puerto debe estar entre 1 y 65535");
            }
        }

        Path frontend = null;
        if (args.length > 0) {
            frontend = Path.of(args[0]).toAbsolutePath().normalize();
            Path anidado = frontend.resolve("frontend");
            if (!Files.isRegularFile(frontend.resolve("index.html")) && Files.isRegularFile(anidado.resolve("index.html"))) {
                frontend = anidado;
            }
        } else {
            try {
                Path ubicacionClases = Path.of(Servidor.class.getProtectionDomain()
                        .getCodeSource().getLocation().toURI());
                for (Path directorio = ubicacionClases; directorio != null; directorio = directorio.getParent()) {
                    Path candidato = encontrarFrontend(directorio);
                    if (candidato != null) {
                        frontend = candidato;
                        break;
                    }
                }
            } catch (java.net.URISyntaxException e) {
                throw new IOException("No se pudo determinar la ubicación del servidor", e);
            }
        }
        if (frontend == null) {
            Path directorio = Path.of("").toAbsolutePath();
            for (int i = 0; i < 5 && directorio != null; i++, directorio = directorio.getParent()) {
                Path candidato = encontrarFrontend(directorio);
                if (candidato != null) {
                    frontend = candidato;
                    break;
                }
            }
        }
        if (frontend == null || !Files.isRegularFile(frontend.resolve("index.html"))) {
            System.err.println("No encuentro la carpeta 'frontend'. Ejecuta desde la raíz del proyecto o pásala como primer argumento.");
            System.exit(1);
        }

        Jugador jugador = new Jugador(1, "Jugador", ROL_JUGADOR);
        RegistroJuegos registro = JuegosDisponibles.crear(new GeneradorReal());
        ApuestaService servicio = new ApuestaService(registro);

        // Escucha solo en esta computadora. Usar IPv4 evita diferencias entre localhost y IPv6.
        HttpServer http;
        try {
            http = HttpServer.create(new InetSocketAddress("127.0.0.1", puerto), 0);
        } catch (BindException e) {
            throw new IOException("El puerto " + puerto + " ya está ocupado. Cierra el servidor anterior o usa otro puerto.", e);
        }
        CanjeadorCodigos canjeador = new CanjeadorCodigos(monto -> jugador.getBilletera().depositar(monto));
        http.createContext("/api/codigos", new CodigosHandler(canjeador));
        http.createContext("/api", new ApiHandler(jugador, registro, servicio));
        http.createContext("/", new ArchivosEstaticos(frontend));
        http.setExecutor(Executors.newFixedThreadPool(8));
        http.start();
        Runtime.getRuntime().addShutdownHook(new Thread(() -> http.stop(0)));
        System.out.println("Casino listo en http://localhost:" + puerto + "  (frontend: " + frontend.toAbsolutePath() + ")");
    }

    private static Path encontrarFrontend(Path directorio) {
        Path candidato = directorio.resolve("frontend");
        if (Files.isRegularFile(candidato.resolve("index.html"))) {
            return candidato;
        }
        Path anidado = candidato.resolve("frontend");
        return Files.isRegularFile(anidado.resolve("index.html")) ? anidado : null;
    }
}