package com.casino.web;

import com.casino.aleatorio.GeneradorReal;
import com.casino.codigos.CanjeadorCodigos;
import com.casino.codigos.CodigosHandler;
import com.casino.config.ConfiguracionCasino;
import com.casino.eventos.EventosCasino;
import com.casino.gacha.GachaService;
import com.casino.guardado.Datos;
import com.casino.guardado.Guardable;
import com.casino.guardado.GuardadoService;
import com.casino.juegos.JuegosDisponibles;
import com.casino.juegos.RegistroJuegos;
import com.casino.logros.LogrosService;
import com.casino.misiones.MisionesService;
import com.casino.modelo.Jugador;
import com.casino.modelo.Rol;
import com.casino.recompensas.RecompensasService;
import com.casino.servicios.ApuestaService;
import com.casino.tienda.TiendaService;
import com.sun.net.httpserver.HttpHandler;
import com.sun.net.httpserver.HttpServer;

import java.io.IOException;
import java.net.BindException;
import java.net.InetSocketAddress;
import java.net.URISyntaxException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Clock;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Arranca el casino web. Ejecutar esta clase y abrir http://127.0.0.1:8080
 * Opcional: primer argumento = carpeta del frontend, segundo = puerto.
 */
public class Servidor {
    private static final Rol ROL_JUGADOR = Rol.JUGADOR;
    private static final int PUERTO_POR_DEFECTO = 8080;

    public static void main(String[] args) throws IOException {
        int puerto = leerPuerto(args);
        Path frontend = args.length > 0 ? resolverFrontend(Path.of(args[0])) : buscarFrontend();
        if (frontend == null || !Files.isRegularFile(frontend.resolve("index.html"))) {
            throw new IOException("No encuentro frontend/index.html. Ejecuta desde la raíz del proyecto o pasa la carpeta frontend como primer argumento.");
        }

        Jugador jugador = new Jugador(1, "Jugador", ROL_JUGADOR);
        RegistroJuegos registro = JuegosDisponibles.crear(new GeneradorReal());
        // Cada ronda terminada se anuncia a quien le interese: recompensas, misiones y logros
        EventosCasino eventos = new EventosCasino();
        ApuestaService servicio = new ApuestaService(registro, eventos);

        CanjeadorCodigos codigos = new CanjeadorCodigos(monto -> jugador.getBilletera().depositar(monto));
        TiendaService tienda = new TiendaService(monto -> jugador.getBilletera().retirar(monto));

        GachaService gacha = new GachaService(String.valueOf(jugador.getId()), new GeneradorReal(),
                monto -> jugador.getBilletera().retirar(monto),
                monto -> jugador.getBilletera().depositar(monto));

        // Niveles, racha, cofre, bote y premios gratis
        RecompensasService recompensas = new RecompensasService(String.valueOf(jugador.getId()), jugador.getBilletera(),
                gacha, new GeneradorReal(), Clock.systemDefaultZone());
        eventos.registrar(recompensas);
        recompensas.conectar(servicio::apostadoEnJuego, id -> tienda.lleva(TiendaService.JUGADOR_UNICO, id));
        servicio.limitarApuesta(recompensas::apuestaMaxima);
        MisionesService misiones = new MisionesService(String.valueOf(jugador.getId()), monto -> jugador.getBilletera().depositar(monto),
                recompensas::regalarCofre, new GeneradorReal(), Clock.systemDefaultZone());
        eventos.registrar(misiones);

        LogrosService logros = new LogrosService(Map.of(
                "nivel", recompensas::nivel,
                "racha", recompensas::mejorRacha,
                "jefes", recompensas::jefesVencidos,
                "remontadas", recompensas::remontadas,
                "compras", () -> tienda.cuantosTiene(TiendaService.JUGADOR_UNICO),
                "cartas", gacha::cartasDistintas));
        eventos.registrar(logros);

        // Tres ranuras de guardado, en la carpeta partidas/ junto a frontend/
        GuardadoService guardado = new GuardadoService(frontend.toAbsolutePath().normalize().resolveSibling("partidas"),
                List.of(guardarSaldo(jugador, servicio), recompensas, misiones, logros, tienda, gacha, codigos), servicio::cancelarRondas);

        HttpServer http;
        try {
            http = HttpServer.create(new InetSocketAddress("127.0.0.1", puerto), 0);
        } catch (BindException e) {
            throw new IOException("El puerto " + puerto + " ya está ocupado. Cierra el servidor anterior o usa otro puerto.", e);
        }
        guardado.arrancar();        // con el puerto ya reservado: así nunca hay dos servidores usando la partida
        http.createContext("/api", conGuardado(guardado, new ApiHandler(jugador, registro, servicio)));
        http.createContext("/api/codigos", conGuardado(guardado, new CodigosHandler(codigos)));
        http.createContext("/api/tienda", conGuardado(guardado, new TiendaHandler(tienda, () -> jugador.getBilletera().getSaldo())));
        http.createContext("/api/logros", conGuardado(guardado, new LogrosHandler(logros, String.valueOf(jugador.getId()))));
        http.createContext("/api/gacha", conGuardado(guardado, new GachaHandler(gacha, String.valueOf(jugador.getId()), () -> jugador.getBilletera().getSaldo())));
        http.createContext("/api/recompensas", conGuardado(guardado, new RecompensasHandler(recompensas)));
        http.createContext("/api/misiones", conGuardado(guardado, new MisionesHandler(misiones)));
        http.createContext("/api/partidas", conGuardado(guardado, new PartidasHandler(guardado)));
        http.createContext("/", new ArchivosEstaticos(frontend));
        ExecutorService executor = Executors.newFixedThreadPool(8);
        http.setExecutor(executor);
        Runtime.getRuntime().addShutdownHook(new Thread(() -> {
            http.stop(0);
            executor.shutdown();
            guardado.guardar();
        }));
        http.start();
        System.out.println("Casino listo en http://127.0.0.1:" + puerto + "  (frontend: " + frontend.toAbsolutePath() + ")");
    }

    /** Atiende las peticiones de una en una y guarda la partida después de cada acción. */
    private static HttpHandler conGuardado(GuardadoService guardado, HttpHandler handler) {
        return ex -> {
            synchronized (guardado) {
                try {
                    handler.handle(ex);
                } finally {
                    if ("POST".equals(ex.getRequestMethod())) guardado.guardar();
                }
            }
        };
    }

    private static Guardable guardarSaldo(Jugador jugador, ApuestaService servicio) {
        return new Guardable() {
            @Override
            public String clave() { return "jugador"; }

            @Override
            public Map<String, Object> exportar() {
                return Map.of("saldo", jugador.getBilletera().getSaldo() + servicio.apostadoEnJuego());
            }

            @Override
            public void importar(Map<String, Object> datos) {
                jugador.getBilletera().fijarSaldo(Datos.largo(datos, "saldo", ConfiguracionCasino.SALDO_INICIAL));
            }
        };
    }

    private static int leerPuerto(String[] args) {
        if (args.length <= 1) return PUERTO_POR_DEFECTO;
        int puerto;
        try {
            puerto = Integer.parseInt(args[1]);
        } catch (NumberFormatException e) {
            throw new IllegalArgumentException("El puerto debe ser un número entero", e);
        }
        if (puerto < 1 || puerto > 65535) {
            throw new IllegalArgumentException("El puerto debe estar entre 1 y 65535");
        }
        return puerto;
    }

    private static Path buscarFrontend() throws IOException {
        try {
            Path clases = Path.of(Servidor.class.getProtectionDomain().getCodeSource().getLocation().toURI());
            for (Path p = clases; p != null; p = p.getParent()) {
                Path encontrado = encontrarFrontend(p);
                if (encontrado != null) return encontrado;
            }
        } catch (URISyntaxException e) {
            throw new IOException("No se pudo determinar la ubicación del servidor", e);
        }

        Path p = Path.of("").toAbsolutePath();
        for (int i = 0; i < 5 && p != null; i++, p = p.getParent()) {
            Path encontrado = encontrarFrontend(p);
            if (encontrado != null) return encontrado;
        }
        return null;
    }

    private static Path resolverFrontend(Path ruta) {
        Path frontend = ruta.toAbsolutePath().normalize();
        if (Files.isRegularFile(frontend.resolve("index.html"))) return frontend;
        Path anidado = frontend.resolve("frontend");
        return Files.isRegularFile(anidado.resolve("index.html")) ? anidado : frontend;
    }

    private static Path encontrarFrontend(Path directorio) {
        Path frontend = directorio.resolve("frontend");
        if (Files.isRegularFile(frontend.resolve("index.html"))) return frontend;
        Path anidado = frontend.resolve("frontend");
        return Files.isRegularFile(anidado.resolve("index.html")) ? anidado : null;
    }
}
