package com.casino.recompensas;

import com.casino.aleatorio.GeneradorAleatorio;
import com.casino.apoyo.Azar;
import com.casino.eventos.EventoRonda;
import com.casino.gacha.GachaService;
import com.casino.gacha.Rareza;
import com.casino.guardado.Datos;
import com.casino.modelo.Billetera;
import com.casino.modelo.ResultadoJuego;
import org.junit.Test;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertThrows;
import static org.junit.Assert.assertTrue;

public class RecompensasServiceTest {
    private static final String YO = "1";
    private static final GeneradorAleatorio SIN_BOTE = limite -> limite - 1;

    private final Billetera billetera = new Billetera(10_000, false);
    private final GachaService gacha = new GachaService(YO, SIN_BOTE, billetera::retirar, billetera::depositar);
    private final RecompensasService r = new RecompensasService(YO, billetera, gacha, SIN_BOTE,
            Clock.fixed(Instant.parse("2027-01-01T12:00:00Z"), ZoneOffset.UTC));

    /** Anuncia una ronda ya pagada y devuelve los chelines extra que dio. */
    private long ronda(String juego, long apostado, long pagado) {
        long antes = billetera.getSaldo();
        r.alTerminarRonda(EventoRonda.de(YO, juego, apostado, pagado,
                pagado > apostado ? ResultadoJuego.Tipo.GANA : pagado == apostado ? ResultadoJuego.Tipo.EMPATE : ResultadoJuego.Tipo.PIERDE));
        return billetera.getSaldo() - antes;
    }

    private void llevar(String... cartas) {
        Map<String, Object> tengo = new java.util.LinkedHashMap<>();
        for (String c : cartas) tengo.put(c, 1L);
        gacha.importar(Map.of("cantidades", tengo));
        gacha.ponerMano(YO, List.of(cartas));
    }

    @Test
    public void sinCartasNoHayExtraEnElNivel1() {
        assertEquals(0, ronda("dados", 1_000, 2_000));
        assertEquals(0, ronda("dados", 1_000, 0));
    }

    @Test
    public void lasCartasPaganAlGanarYConsuelanAlPerder() {
        llevar("telon", "dados", "viajero");                       // +10 % ganancias, +8 % en los dados y 6 % de vuelta
        assertEquals(180, ronda("dados", 1_000, 2_000));
        assertEquals(60, ronda("dados", 1_000, 0));
        assertEquals("un empate no da nada", 0, ronda("dados", 1_000, 1_000));
        r.importar(Map.of());                                      // de vuelta al nivel 1, para que no suba justo ahora
        assertEquals("la carta de los dados no sirve en otra mesa", 100, ronda("blackjack", 1_000, 2_000));
    }

    @Test
    public void lasCartasDeExperienciaYFiebre() {
        ronda("dados", 100, 0);
        assertEquals(20L, r.estado().get("xp"));
        assertEquals(8, Datos.mapa(r.estado().get("fiebre")).get("carga"));
        llevar("luna", "farol");                                   // +40 % EXP y +10 % fiebre
        for (int i = 0; i < 2; i++) ronda("dados", 100, 0);
        assertEquals(20L + 28 * 2, r.estado().get("xp"));
        assertEquals("8 × 1,1 se redondea a 8", 8 * 3, Datos.mapa(r.estado().get("fiebre")).get("carga"));
    }

    @Test
    public void laFiebreMultiplicaYSeGasta() {
        assertThrows(IllegalStateException.class, r::encenderFiebre);
        r.importar(Map.of("fiebreCarga", 100L));
        r.encenderFiebre();
        assertEquals(1_000, ronda("dados", 1_000, 2_000));
        assertTrue("con tope", ronda("dados", 5_000, 10_000) <= RecompensasService.FIEBRE_TOPE_POR_NIVEL + 250);
        assertThrows(IllegalStateException.class, r::encenderFiebre);
    }

    @Test
    public void subirDeNivelPagaYAbreApuestas() {
        assertEquals(1_000, r.apuestaMaxima());
        r.importar(Map.of("xp", 95L));
        assertEquals("premio del nivel 2", 500, ronda("dados", 100, 0));
        assertEquals(2, r.nivel());
        assertEquals(2_000, r.apuestaMaxima());
    }

    @Test
    public void elCofreLlegaCadaDiezPartidas() {
        for (int i = 0; i < 9; i++) ronda("dados", 10, 10);
        assertThrows(IllegalStateException.class, r::abrirCofre);
        ronda("dados", 10, 10);
        long antes = billetera.getSaldo();
        Map<String, Object> premio = r.abrirCofre();
        assertEquals(antes + (long) premio.get("monto"), billetera.getSaldo());
        assertEquals(0, premio.get("cofres"));
    }

    @Test
    public void laPiedadDeLosCofres() {
        Cofres c = new Cofres();
        int sinSr = 0, sinSsr = 0;
        GeneradorAleatorio azar = Azar.semilla(4);
        for (int i = 0; i < 50_000; i++) {
            Cofres.Contenido d = c.abrir(azar);
            sinSr = d.rango() == Rareza.R ? sinSr + 1 : 0;
            sinSsr = d.rango() == Rareza.SSR ? 0 : sinSsr + 1;
            assertTrue(sinSr < Cofres.CADA_SR && sinSsr < Cofres.CADA_SSR);
            if (d.rango() == Rareza.SSR) assertEquals(Rareza.SR, d.cartaMinima());
        }
    }

    @Test
    public void elDobleSoloSeJuegaConUnPremio() {
        assertThrows(IllegalStateException.class, () -> r.doblar("rojo"));
        ronda("dados", 100, 200);
        long antes = billetera.getSaldo();
        Map<String, Object> d = r.doblar("negro");                 // este azar siempre saca negro
        assertEquals(true, d.get("acerto"));
        assertEquals(antes + 200, billetera.getSaldo());
        r.plantarDoble();
        assertThrows(IllegalStateException.class, () -> r.doblar("negro"));
    }

    @Test
    public void elRescateEsSoloSinChelines() {
        assertThrows(IllegalStateException.class, r::rescatar);
        billetera.fijarSaldo(499);
        r.rescatar();
        assertTrue(billetera.getSaldo() > 499);
    }

    @Test
    public void laRuletaDiariaSoloUnaVezAlDia() {
        r.girarDiaria();
        assertThrows(IllegalStateException.class, r::girarDiaria);
        assertFalse((boolean) Datos.mapa(r.estado().get("ruleta")).get("disponible"));
    }
}
