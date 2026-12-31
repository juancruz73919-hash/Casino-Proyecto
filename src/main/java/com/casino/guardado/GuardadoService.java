package com.casino.guardado;

import com.casino.web.Json;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.AtomicMoveNotSupportedException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Tres ranuras de guardado, cada una en un archivo JSON (partidas/ranura-1.json...).
 * La ranura activa se guarda sola cuando algo cambia. Se escribe primero en un archivo temporal
 * y luego se reemplaza, para que un corte a mitad de guardado no estropee la partida.
 * Un archivo dañado nunca se sobrescribe solo: hay que borrarlo a propósito.
 */
public class GuardadoService {
    public static final int RANURAS = 3;
    private static final long VERSION = 1;

    private final Path carpeta;
    private final List<Guardable> partes;
    private final Runnable cancelarRondas;
    private int activa;              // 0 = ninguna (no se guarda)
    private String ultimo = "";
    private String problema = "";

    public GuardadoService(Path carpeta, List<Guardable> partes, Runnable cancelarRondas) {
        this.carpeta = carpeta;
        this.partes = List.copyOf(partes);
        this.cancelarRondas = cancelarRondas;
    }

    /** Al arrancar: sigue la última partida. Si está dañada, usa una ranura vacía sin tocarla. */
    public synchronized void arrancar() {
        int n = 1;
        try {
            n = Integer.parseInt(Files.readString(carpeta.resolve("activa.txt")).trim());
        } catch (IOException | NumberFormatException e) { /* primera vez */ }
        if (n < 1 || n > RANURAS) n = 1;
        try {
            abrir(n);
        } catch (IllegalStateException e) {
            String aviso = e.getMessage();
            for (int i = 1; i <= RANURAS; i++) {
                if (!Files.exists(archivo(i))) { abrir(i); break; }
            }
            problema = aviso + (activa == 0 ? " No quedan ranuras vacías: esta partida no se está guardando." : " Se abrió la ranura " + activa + ".");
            System.err.println("[guardado] " + problema);
        }
    }

    public synchronized void cambiar(int n) {
        validar(n);
        if (n == activa) return;
        if (!guardar()) throw new IllegalStateException(problema);   // no se abandona una partida sin guardarla
        abrir(n);
    }

    /** Borra una ranura. Si es la que se está jugando, empieza de cero en ella. */
    public synchronized void borrar(int n) {
        validar(n);
        try {
            Files.deleteIfExists(archivo(n));
        } catch (IOException e) {
            throw new IllegalStateException("No se pudo borrar la ranura " + n + ".");
        }
        if (n == activa) abrir(n);
    }

    /** Guarda si algo cambió. Devuelve false si no se pudo escribir. */
    public synchronized boolean guardar() {
        if (activa == 0) return true;
        Map<String, Object> d = new LinkedHashMap<>();
        d.put("version", VERSION);
        for (Guardable p : partes) d.put(p.clave(), p.exportar());
        String contenido = Json.escribir(d);
        if (contenido.equals(ultimo)) return true;
        d.put("guardado", Instant.now().toString());
        try {
            escribir(archivo(activa), Json.escribir(d));
            ultimo = contenido;
            problema = "";
            return true;
        } catch (IOException e) {
            problema = "No se pudo guardar la partida en " + carpeta + ".";
            System.err.println("[guardado] " + problema + " " + e);
            return false;
        }
    }

    public synchronized Map<String, Object> estado() {
        List<Map<String, Object>> lista = new ArrayList<>();
        for (int n = 1; n <= RANURAS; n++) {
            Map<String, Object> r = new LinkedHashMap<>();
            r.put("numero", n);
            r.put("activa", n == activa);
            r.put("vacia", !Files.exists(archivo(n)));
            r.put("danada", false);
            try {
                Map<String, Object> d = leer(n);
                r.put("saldo", Datos.largo(Datos.mapa(d.get("jugador")), "saldo", 0));
                r.put("nivel", Datos.entero(Datos.mapa(d.get("recompensas")), "nivel", 1));
                r.put("cartas", Datos.mapa(Datos.mapa(d.get("gacha")).get("cantidades")).size());
                r.put("guardado", Datos.texto(d, "guardado"));
            } catch (IllegalStateException e) {
                r.put("danada", true);
            }
            lista.add(r);
        }
        Map<String, Object> e = new LinkedHashMap<>();
        e.put("activa", activa);
        e.put("problema", problema);
        e.put("ranuras", lista);
        return e;
    }

    private void abrir(int n) {
        Map<String, Object> d = leer(n);         // si está dañada lanza aquí, antes de cambiar nada
        cancelarRondas.run();
        for (Guardable p : partes) p.importar(Datos.mapa(d.get(p.clave())));
        activa = n;
        ultimo = "";
        problema = "";
        guardar();
        try {
            escribir(carpeta.resolve("activa.txt"), String.valueOf(n));
        } catch (IOException e) {
            System.err.println("[guardado] No se pudo recordar la ranura activa: " + e);
        }
    }

    private Map<String, Object> leer(int n) {
        if (!Files.exists(archivo(n))) return Map.of();
        try {
            Map<String, Object> d = Datos.mapa(Json.leer(Files.readString(archivo(n))));
            if (Datos.largo(d, "version", 0) != VERSION || !(d.get("jugador") instanceof Map)) throw new IllegalArgumentException("formato");
            return d;
        } catch (IOException | IllegalArgumentException e) {
            throw new IllegalStateException("La ranura " + n + " está dañada y no se puede abrir.");
        }
    }

    private void escribir(Path destino, String texto) throws IOException {
        Files.createDirectories(carpeta);
        Path temporal = destino.resolveSibling(destino.getFileName() + ".tmp");
        Files.write(temporal, texto.getBytes(StandardCharsets.UTF_8));
        try {
            Files.move(temporal, destino, StandardCopyOption.ATOMIC_MOVE, StandardCopyOption.REPLACE_EXISTING);
        } catch (AtomicMoveNotSupportedException e) {
            Files.move(temporal, destino, StandardCopyOption.REPLACE_EXISTING);
        }
    }

    private Path archivo(int n) {
        return carpeta.resolve("ranura-" + n + ".json");
    }

    private static void validar(int n) {
        if (n < 1 || n > RANURAS) throw new IllegalArgumentException("Esa ranura no existe.");
    }
}
