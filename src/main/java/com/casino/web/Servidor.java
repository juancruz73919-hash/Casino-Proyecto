package com.casino.web;

import com.casino.aleatorio.GeneradorReal;
import com.casino.codigos.CanjeadorCodigos;
import com.casino.codigos.CodigosHandler;
import com.casino.config.ConfiguracionCasino;
import com.casino.eventos.EventosCasino;
import com.casino.festival.FestivalService;
import com.casino.gacha.GachaService;
import com.casino.guardado.Datos;
import com.casino.guardado.Guardable;
import com.casino.guardado.GuardadoService;
import com.casino.jefes.CarreraJefes;
import com.casino.juegos.JuegosDisponibles;
import com.casino.juegos.RegistroJuegos;
import com.casino.juegos.pesca.AcuarioService;
import com.casino.logros.LogrosService;
import com.casino.maestrias.MaestriasService;
import com.casino.mejoras.MejorasService;
import com.casino.misiones.MisionesService;
import com.casino.modelo.Jugador;
import com.casino.modelo.Rol;
import com.casino.recompensas.RecompensasService;
import com.casino.servicios.ApuestaService;
import com.casino.tienda.TiendaService;
import com.sun.net.httpserver.HttpHandler;
import com.sun.net.httpserver.HttpServer;

import java.awt.Desktop;
import java.awt.GraphicsEnvironment;
import java.io.IOException;
import java.net.BindException;
import java.net.InetSocketAddress;
import java.net.URI;
import java.net.URISyntaxException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Clock;
import java.util.LinkedHashMap;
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

    public static void main(String[] args) {
        try {
            arrancar(args);
        } catch (IOException | IllegalArgumentException e) {
            System.err.println();
            System.err.println("No se pudo abrir el casino: " + e.getMessage());
            System.exit(1);
        }
    }

    private static void arrancar(String[] args) throws IOException {
        int puerto = leerPuerto(args);
        Path frontend = args.length > 0 ? resolverFrontend(Path.of(args[0])) : buscarFrontend();
        if (frontend == null || !Files.isRegularFile(frontend.resolve("index.html"))) {
            throw new IOException("no encuentro frontend/index.html. Ejecuta desde la raíz del proyecto o pasa la carpeta frontend como primer argumento.");
        }

        // Tres ranuras de guardado, en la carpeta partidas/ junto a frontend/
        Path partidas = frontend.toAbsolutePath().normalize().resolveSibling("partidas");
        HttpServer http = reservarPuerto(puerto, partidas);   // con el puerto reservado nunca hay dos servidores usando la partida
        InstanciaUnica.apuntar(partidas);
        servir(http, frontend, partidas);

        String direccion = "http://127.0.0.1:" + puerto;
        System.out.println("Casino listo en " + direccion + "  (frontend: " + frontend.toAbsolutePath() + ")");
        System.out.println("Para cerrarlo, cierra esta ventana o pulsa Ctrl + C.");
        abrirNavegador(direccion);
    }

    /** Monta el casino entero en ese servidor y lo arranca. Devuelve cómo apagarlo guardando la partida. */
    static Runnable servir(HttpServer http, Path frontend, Path partidas) {
        Jugador jugador = new Jugador(1, "Jugador", ROL_JUGADOR);
        AcuarioService acuario = new AcuarioService();
        RegistroJuegos registro = JuegosDisponibles.crear(new GeneradorReal(), acuario);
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

        // Árbol de mejoras, maestría de cada mesa y festivales
        String jugadorId = String.valueOf(jugador.getId());
        MejorasService mejoras = new MejorasService(jugador.getBilletera()::getSaldo, monto -> jugador.getBilletera().retirar(monto));
        gacha.conectarMejoras(mejoras::nivel);
        Map<String, String> mesas = new LinkedHashMap<>();
        registro.catalogo().forEach(j -> mesas.put(j.id(), j.nombre()));
        FestivalService festival = new FestivalService(List.copyOf(mesas.keySet()), new GeneradorReal(), Clock.systemDefaultZone(), mejoras::nivel);

        MaestriasService[] maestrias = new MaestriasService[1];   // los logros la consultan y ella lee las victorias de los logros
        LogrosService logros = new LogrosService(Map.ofEntries(
                Map.entry("nivel", recompensas::nivel),
                Map.entry("racha", recompensas::mejorRacha),
                Map.entry("jefes", recompensas::jefesVencidos),
                Map.entry("remontadas", recompensas::remontadas),
                Map.entry("triples", recompensas::triplesGanados),
                Map.entry("festivales", recompensas::festivalesGanados),
                Map.entry("compras", () -> tienda.cuantosTiene(TiendaService.JUGADOR_UNICO)),
                Map.entry("cartas", gacha::cartasDistintas),
                Map.entry("hanafuda", () -> gacha.cartasDe("hanafuda")),
                Map.entry("peces", acuario::especies),
                Map.entry("mejoras", mejoras::compradas),
                Map.entry("maestria", () -> maestrias[0].mejorNivel())));
        maestrias[0] = new MaestriasService(jugadorId, mesas, mejoras::nivel, juego -> logros.victorias(jugadorId, juego), recompensas::avisar);
        recompensas.conectarProgreso(mejoras::nivel, maestrias[0]::porcentaje, festival::porcentaje);
        eventos.registrar(maestrias[0]);        // después de recompensas: la partida paga con la maestría que ya tenías
        eventos.registrar(logros);

        CarreraJefes jefes = new CarreraJefes(monto -> jugador.getBilletera().retirar(monto), monto -> jugador.getBilletera().depositar(monto),
                recompensas::apuestaMaxima, premiosDeJefe(jugadorId, gacha, recompensas), new GeneradorReal());

        GuardadoService guardado = new GuardadoService(partidas,
                List.of(guardarSaldo(jugador, servicio), recompensas, misiones, logros, maestrias[0], mejoras, festival, tienda, gacha, acuario, codigos, jefes), servicio::cancelarRondas);

        guardado.arrancar();
        http.createContext("/api", conGuardado(guardado, new ApiHandler(jugador, registro, servicio)));
        http.createContext("/api/codigos", conGuardado(guardado, new CodigosHandler(codigos)));
        http.createContext("/api/tienda", conGuardado(guardado, new TiendaHandler(tienda, () -> jugador.getBilletera().getSaldo())));
        http.createContext("/api/logros", conGuardado(guardado, new LogrosHandler(logros, String.valueOf(jugador.getId()))));
        http.createContext("/api/gacha", conGuardado(guardado, new GachaHandler(gacha, String.valueOf(jugador.getId()), () -> jugador.getBilletera().getSaldo())));
        http.createContext("/api/recompensas", conGuardado(guardado, new RecompensasHandler(recompensas, festival, mejoras)));
        http.createContext("/api/mejoras", conGuardado(guardado, new ProgresoHandler(mejoras, maestrias[0])));
        http.createContext("/api/maestrias", conGuardado(guardado, new ProgresoHandler(mejoras, maestrias[0])));
        http.createContext("/api/misiones", conGuardado(guardado, new MisionesHandler(misiones)));
        http.createContext("/api/acuario", conGuardado(guardado, new AcuarioHandler(acuario)));
        http.createContext("/api/jefes", conGuardado(guardado, new JefesHandler(jefes, () -> jugador.getBilletera().getSaldo())));
        http.createContext("/api/partidas", conGuardado(guardado, new PartidasHandler(guardado)));
        http.createContext("/", new ArchivosEstaticos(frontend));
        ExecutorService executor = Executors.newCachedThreadPool();   // cada ventana abierta ocupa un hilo (Presencia)
        http.setExecutor(executor);
        Runnable apagar = () -> {
            http.stop(0);
            executor.shutdown();
            guardado.guardar();
        };
        Runtime.getRuntime().addShutdownHook(new Thread(apagar));
        http.start();
        return apagar;
    }

    /** Si el puerto lo tiene un casino anterior, lo cierra y ocupa su lugar. */
    private static HttpServer reservarPuerto(int puerto, Path partidas) throws IOException {
        InetSocketAddress direccion = new InetSocketAddress("127.0.0.1", puerto);
        try {
            return HttpServer.create(direccion, 0);
        } catch (BindException ocupado) {
            if (InstanciaUnica.cerrarAnterior(partidas)) {
                System.out.println("El casino ya estaba abierto: cierro el anterior y abro este.");
                for (int i = 0; i < 30; i++) {          // el sistema tarda un instante en soltar el puerto
                    try {
                        return HttpServer.create(direccion, 0);
                    } catch (BindException e) {
                        try {
                            Thread.sleep(100);
                        } catch (InterruptedException x) {
                            Thread.currentThread().interrupt();
                            break;
                        }
                    }
                }
            }
            throw new IOException("el puerto " + puerto + " lo está usando otro programa. "
                    + "Cierra la otra ventana del casino (o el botón rojo de detener) y vuelve a intentarlo.", ocupado);
        }
    }

    private static void abrirNavegador(String direccion) {
        try {
            if (!GraphicsEnvironment.isHeadless() && Desktop.isDesktopSupported() && Desktop.getDesktop().isSupported(Desktop.Action.BROWSE)) {
                Desktop.getDesktop().browse(URI.create(direccion));
            }
        } catch (IOException | RuntimeException e) {
            System.out.println("Abre tú mismo esa dirección en el navegador.");
        }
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

    private static CarreraJefes.Premios premiosDeJefe(String jugadorId, GachaService gacha, RecompensasService recompensas) {
        return new CarreraJefes.Premios() {
            @Override
            public boolean carta(String id) { return gacha.regalar(jugadorId, id); }

            @Override
            public void cofre() { recompensas.regalarCofre(); }

            @Override
            public Map<String, Object> tirada() {
                GachaService.Salida s = gacha.tirarGratis(jugadorId);
                return Map.of("id", s.carta().id(), "nombre", s.carta().nombre(), "rareza", s.carta().rareza(), "nueva", s.nueva(), "devuelve", s.devuelve());
            }

            @Override
            public void experiencia(long puntos) { recompensas.darExperiencia(puntos); }

            @Override
            public boolean tieneCarta(String id) { return gacha.cantidad(jugadorId, id) > 0; }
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

    static Path buscarFrontend() throws IOException {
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
