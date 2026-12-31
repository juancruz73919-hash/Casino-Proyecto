package com.casino.web;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.util.Optional;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;

/**
 * Evita el error de "puerto ocupado" al volver a ejecutar el casino: cada servidor apunta su proceso
 * en partidas/servidor.txt, y el siguiente lo cierra antes de empezar. No se pierde nada, porque la
 * partida se guarda después de cada jugada.
 *
 * Se apunta también la hora de inicio, para no cerrar nunca otro programa que haya heredado el número.
 */
final class InstanciaUnica {
    private InstanciaUnica() {}

    static void apuntar(Path carpeta) {
        ProcessHandle yo = ProcessHandle.current();
        try {
            Files.createDirectories(carpeta);
            Files.writeString(archivo(carpeta), yo.pid() + " " + inicio(yo));
        } catch (IOException e) {
            System.err.println("[servidor] No se pudo apuntar el proceso: " + e);   // solo afecta a la próxima vez
        }
    }

    /** Cierra el casino anterior si sigue abierto. Devuelve false si no hay ninguno apuntado. */
    static boolean cerrarAnterior(Path carpeta) {
        String[] datos;
        try {
            datos = Files.readString(archivo(carpeta)).trim().split(" ");
        } catch (IOException e) {
            return false;
        }
        try {
            Optional<ProcessHandle> anterior = ProcessHandle.of(Long.parseLong(datos[0]));
            if (datos.length != 2 || anterior.isEmpty()) return false;
            ProcessHandle p = anterior.get();
            long inicio = inicio(p);
            if (inicio == 0 || inicio != Long.parseLong(datos[1]) || p.pid() == ProcessHandle.current().pid()) return false;
            p.destroy();
            try {
                p.onExit().get(4, TimeUnit.SECONDS);
            } catch (TimeoutException e) {
                p.destroyForcibly();
            }
            return true;
        } catch (NumberFormatException | ExecutionException | IllegalStateException e) {
            return false;
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return false;
        }
    }

    private static long inicio(ProcessHandle p) {
        return p.info().startInstant().map(Instant::toEpochMilli).orElse(0L);
    }

    private static Path archivo(Path carpeta) {
        return carpeta.resolve("servidor.txt");
    }
}
