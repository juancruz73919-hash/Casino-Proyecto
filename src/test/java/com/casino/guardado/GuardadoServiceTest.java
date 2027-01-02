package com.casino.guardado;

import org.junit.Before;
import org.junit.Rule;
import org.junit.Test;
import org.junit.rules.TemporaryFolder;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertThrows;
import static org.junit.Assert.assertTrue;

public class GuardadoServiceTest {
    @Rule public final TemporaryFolder temporal = new TemporaryFolder();
    private Path carpeta;
    private final Saldo saldo = new Saldo();

    /** Una parte mínima de la partida. */
    private static class Saldo implements Guardable {
        long valor;
        @Override public String clave() { return "jugador"; }
        @Override public Map<String, Object> exportar() { return Map.of("saldo", valor); }
        @Override public void importar(Map<String, Object> d) { valor = Datos.largo(d, "saldo", 1_000); }
    }

    private GuardadoService guardado;

    @Before
    public void abrir() {
        carpeta = temporal.getRoot().toPath();
        guardado = new GuardadoService(carpeta, List.of(saldo), () -> { });
        guardado.arrancar();
    }

    @Test
    public void lasRanurasNoSeMezclan() {
        assertEquals(1_000, saldo.valor);
        saldo.valor = 5_000;
        guardado.cambiar(2);
        assertEquals(1_000, saldo.valor);
        saldo.valor = 77;
        guardado.cambiar(1);
        assertEquals(5_000, saldo.valor);
    }

    @Test
    public void alVolverSigueLaUltimaPartida() {
        guardado.cambiar(3);
        saldo.valor = 4_321;
        assertTrue(guardado.guardar());
        abrir();
        assertEquals(4_321, saldo.valor);
        assertEquals(3, guardado.estado().get("activa"));
    }

    @Test
    public void unaPartidaDanadaNoSePisa() throws IOException {
        Path archivo = carpeta.resolve("ranura-1.json");
        Files.writeString(archivo, "{\"version\":1,\"jugador\":");
        abrir();
        assertEquals("{\"version\":1,\"jugador\":", Files.readString(archivo));
        assertEquals(2, guardado.estado().get("activa"));
        assertThrows(IllegalStateException.class, () -> guardado.cambiar(1));
    }

    @Test
    public void borrarLaActivaEmpiezaDeCero() {
        saldo.valor = 9_999;
        guardado.guardar();
        guardado.borrar(1);
        assertEquals(1_000, saldo.valor);
    }
}
