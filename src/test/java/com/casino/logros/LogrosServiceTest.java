package com.casino.logros;

import org.junit.Test;

import java.util.Map;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertThrows;
import static org.junit.Assert.assertTrue;

public class LogrosServiceTest {
    private static final String YO = "jugador-unico";
    private final LogrosService logros = new LogrosService(Map.of());

    private static LogrosService.Estado zorro(LogrosService s) {
        return s.estados(YO).stream().filter(e -> e.logro().id().equals("zorro_amigo")).findFirst().orElseThrow();
    }

    @Test
    public void cincuentaCariciasDesbloqueanElLogroSecreto() {
        assertTrue(zorro(logros).logro().secreto());
        logros.acariciar(YO, 20);
        logros.acariciar(YO, 20);
        logros.acariciar(YO, 9);
        assertFalse(zorro(logros).desbloqueado());
        logros.acariciar(YO, 1);
        assertTrue(zorro(logros).desbloqueado());
    }

    @Test
    public void unSoloEnvioNoPuedeSumarMasDeVeinte() {
        assertEquals(20, logros.acariciar(YO, 1_000_000));
        assertThrows(IllegalArgumentException.class, () -> logros.acariciar(YO, 0));
        assertThrows(IllegalArgumentException.class, () -> logros.acariciar(YO, -5));
    }

    @Test
    public void lasCariciasSeGuardanConLaPartida() {
        for (int i = 0; i < 3; i++) logros.acariciar(YO, 20);
        LogrosService otro = new LogrosService(Map.of());
        otro.importar(logros.exportar());
        assertTrue(zorro(otro).desbloqueado());
        assertEquals(61, otro.acariciar(YO, 1));
    }
}
