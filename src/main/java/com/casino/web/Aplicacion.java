package com.casino.web;

import com.sun.net.httpserver.HttpServer;

import javax.swing.JOptionPane;
import java.awt.Desktop;
import java.awt.GraphicsEnvironment;
import java.io.File;
import java.io.IOException;
import java.io.PrintStream;
import java.net.BindException;
import java.net.HttpURLConnection;
import java.net.InetSocketAddress;
import java.net.URI;
import java.nio.channels.FileChannel;
import java.nio.channels.FileLock;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.util.ArrayList;
import java.util.List;

/**
 * El casino como programa de Windows (lo arranca Casino.exe, ver la carpeta windows/).
 *   - Abre el juego a pantalla completa, sin pestañas ni barra de título: usa Edge, que viene con Windows, o Chrome.
 *   - Se apaga con el botón de apagado del juego (ventana.js) o al cerrar la ventana.
 *   - Guarda las partidas en la carpeta del usuario, para que no se pierdan al actualizar el programa.
 *   - Si ya estaba abierto, no arranca otro: le pide al primero que abra una ventana.
 * Para desarrollar se sigue usando Servidor.
 */
public final class Aplicacion {
    private static final int PUERTO = 47_811;            // siempre el mismo, para que la ventana recuerde tus ajustes
    private static final int PUERTOS_A_PROBAR = 10;
    private static final long GRACIA_MS = 5_000;         // lo que se espera tras cerrar la ventana (recargar también la cierra)
    private static final long SIN_VENTANA_MS = 30_000;   // si Edge no llega a conectar, se prueba el navegador normal
    private static final long ABANDONO_MS = 180_000;
    private static final String CABECERA = "X-Casino";   // una página web no puede mandarla: solo Casino.exe abre ventanas

    private static final long CIERRE_MS = 2_500;         // lo que tiene la ventana para cerrarse sola cuando se pulsa apagar

    private static volatile Process ventana;
    private static volatile boolean apagado;

    private Aplicacion() {}

    public static void main(String[] args) {
        try {
            abrir(carpetaDeDatos());
        } catch (IOException | RuntimeException e) {
            e.printStackTrace();
            avisar("No se pudo abrir el casino: " + e.getMessage());
            System.exit(1);
        }
    }

    private static void abrir(Path datos) throws IOException {
        Files.createDirectories(datos);
        Path puertoAbierto = datos.resolve("puerto.txt");
        FileChannel canal = FileChannel.open(datos.resolve("abierto.lock"), StandardOpenOption.CREATE, StandardOpenOption.WRITE);
        FileLock turno = canal.tryLock();
        for (int i = 0; turno == null && i < 40; i++) {       // ya hay un casino abierto, o uno cerrándose
            if (pedirVentana(puertoAbierto)) return;
            dormir(250);
            turno = canal.tryLock();
        }
        if (turno == null) throw new IOException("ya hay un casino abierto que no responde. Reinicia el equipo y vuelve a intentarlo.");

        PrintStream registro = new PrintStream(Files.newOutputStream(datos.resolve("casino.log")), true, StandardCharsets.UTF_8);
        System.setOut(registro);
        System.setErr(registro);

        HttpServer http = reservarPuerto();
        int puerto = http.getAddress().getPort();
        URI direccion = URI.create("http://127.0.0.1:" + puerto + "/?app=1");
        Presencia presencia = new Presencia();
        http.createContext("/api/presente", presencia);
        http.createContext("/api/ventana", ex -> {
            boolean esCasino = "POST".equals(ex.getRequestMethod()) && ex.getRequestHeaders().containsKey(CABECERA);
            if (esCasino) {
                presencia.reiniciarEspera();
                abrirVentana(direccion, datos);
            }
            ex.sendResponseHeaders(esCasino ? 204 : 403, -1);
            ex.close();
        });
        http.createContext("/api/cerrar", ex -> {
            boolean esCasino = "POST".equals(ex.getRequestMethod()) && ex.getRequestHeaders().containsKey(CABECERA);
            ex.sendResponseHeaders(esCasino ? 204 : 403, -1);
            ex.close();
            if (esCasino) apagado = true;
        });
        Runnable apagar = Servidor.servir(http, Servidor.buscarFrontend(), datos.resolve("partidas"));
        Files.writeString(puertoAbierto, String.valueOf(puerto));
        System.out.println("Casino abierto en " + direccion);

        boolean alternativa = !abrirVentana(direccion, datos);
        while (!apagado && (presencia.huboAlguna() ? presencia.vacioMs() < GRACIA_MS : presencia.vacioMs() < ABANDONO_MS)) {
            if (!presencia.huboAlguna() && !alternativa && presencia.vacioMs() > SIN_VENTANA_MS) {
                alternativa = true;
                abrirNavegador(direccion);
            }
            dormir(300);
        }
        System.out.println(apagado ? "Botón de apagado: se cierra el casino." : "Ventana cerrada: se apaga el casino.");
        if (apagado) cerrarVentana(presencia);
        presencia.cerrar();
        apagar.run();
        System.exit(0);              // también suelta el turno (abierto.lock)
    }

    /** %LOCALAPPDATA%\Casino Virtual en Windows. Se puede cambiar con -Dcasino.datos=carpeta. */
    private static Path carpetaDeDatos() {
        String elegida = System.getProperty("casino.datos");
        if (elegida != null) return Path.of(elegida).toAbsolutePath();
        String local = System.getenv("LOCALAPPDATA");
        return local != null && !local.isBlank() ? Path.of(local, "Casino Virtual") : Path.of(System.getProperty("user.home"), ".casino-virtual");
    }

    private static HttpServer reservarPuerto() throws IOException {
        for (int i = 0; i < PUERTOS_A_PROBAR; i++) {
            try {
                return HttpServer.create(new InetSocketAddress("127.0.0.1", PUERTO + i), 0);
            } catch (BindException e) { /* lo usa otro programa: el siguiente */ }
        }
        return HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
    }

    /** Le dice al casino que ya está abierto que saque una ventana. */
    private static boolean pedirVentana(Path puertoAbierto) {
        try {
            int puerto = Integer.parseInt(Files.readString(puertoAbierto).trim());
            HttpURLConnection c = (HttpURLConnection) URI.create("http://127.0.0.1:" + puerto + "/api/ventana").toURL().openConnection();
            c.setRequestMethod("POST");
            c.setRequestProperty(CABECERA, "1");
            c.setConnectTimeout(1_000);
            c.setReadTimeout(5_000);
            return c.getResponseCode() == 204;
        } catch (IOException | RuntimeException e) {
            return false;
        }
    }

    /* ---------- la ventana ---------- */
    private static boolean abrirVentana(URI direccion, Path datos) {
        for (String programa : navegadores()) {
            List<String> orden = List.of(programa, "--app=" + direccion, "--user-data-dir=" + datos.resolve("ventana"),
                    "--start-fullscreen", "--no-first-run", "--no-default-browser-check", "--disable-features=Translate", "--disable-background-mode",
                    "--hide-crash-restore-bubble");
            try {
                Process nueva = new ProcessBuilder(orden).redirectErrorStream(true).redirectOutput(ProcessBuilder.Redirect.DISCARD).start();
                if (ventana == null || !ventana.isAlive()) ventana = nueva;     // la segunda ventana la abre el mismo Edge
                System.out.println("Ventana con " + programa);
                return true;
            } catch (IOException e) {
                System.err.println("No se pudo abrir " + programa + ": " + e.getMessage());
            }
        }
        abrirNavegador(direccion);
        return false;
    }

    /** La página se cierra ella misma; si no pudo, se cierra su navegador (es uno aparte: no toca el del usuario). */
    private static void cerrarVentana(Presencia presencia) {
        long hasta = System.nanoTime() + CIERRE_MS * 1_000_000;
        while (presencia.vacioMs() == 0 && System.nanoTime() < hasta) dormir(100);
        Process v = ventana;
        if (v == null || !v.isAlive()) return;
        dormir(600);                 // Edge termina de guardar tus ajustes
        v.descendants().forEach(ProcessHandle::destroy);
        v.destroy();
    }

    /** Dónde suelen estar Edge y Chrome. Con -Dcasino.navegador=programa se usa ese. */
    private static List<String> navegadores() {
        String elegido = System.getProperty("casino.navegador");
        if (elegido != null) return List.of(elegido);
        List<String> encontrados = new ArrayList<>();
        for (String resto : List.of("Microsoft\\Edge\\Application\\msedge.exe", "Google\\Chrome\\Application\\chrome.exe")) {
            for (String base : List.of("ProgramFiles(x86)", "ProgramFiles", "LOCALAPPDATA")) {
                String carpeta = System.getenv(base);
                if (carpeta == null) continue;
                File f = new File(carpeta, resto);
                if (f.isFile()) encontrados.add(f.getPath());
            }
        }
        return encontrados;
    }

    private static void abrirNavegador(URI direccion) {
        try {
            if (!GraphicsEnvironment.isHeadless() && Desktop.isDesktopSupported()) {
                Desktop.getDesktop().browse(direccion);
                return;
            }
        } catch (IOException | RuntimeException e) {
            System.err.println("No se pudo abrir el navegador: " + e);
        }
        avisar("Abre esta dirección en tu navegador: " + direccion);
    }

    private static void avisar(String texto) {
        if (GraphicsEnvironment.isHeadless()) System.err.println(texto);
        else new Thread(() -> JOptionPane.showMessageDialog(null, texto, "Casino Virtual", JOptionPane.INFORMATION_MESSAGE)).start();
    }

    private static void dormir(long ms) {
        try {
            Thread.sleep(ms);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }
}
