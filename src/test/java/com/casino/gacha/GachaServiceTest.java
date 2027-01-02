package com.casino.gacha;

import com.casino.aleatorio.GeneradorAleatorio;
import com.casino.apoyo.Azar;
import com.casino.modelo.Billetera;
import org.junit.Test;

import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertThrows;
import static org.junit.Assert.assertTrue;

public class GachaServiceTest {
    private static final String YO = "1";
    private static final GeneradorAleatorio SIN_SUERTE = limite -> limite - 1;      // siempre la rareza más común
    private final Billetera billetera = new Billetera(1_000_000, false);

    private GachaService gacha(GeneradorAleatorio azar) {
        return new GachaService(YO, azar, billetera::retirar, billetera::depositar);
    }

    @Test
    public void sinSuerteLaPiedadSeCumpleIgual() {
        GachaService g = gacha(SIN_SUERTE);
        int especiales = 0;
        for (int i = 0; i < 4; i++) {
            List<GachaService.Salida> cartas = g.tirar(YO, 10).cartas();
            assertTrue("cada tirada de 10 trae una SR o mejor", cartas.stream().anyMatch(s -> s.carta().rareza() != Rareza.R));
            especiales += (int) cartas.stream().filter(s -> s.carta().rareza() == Rareza.SSR).count();
        }
        assertEquals("una SSR en 40 cartas", 1, especiales);
    }

    @Test
    public void laRepetidaDevuelveParte() {
        GachaService g = gacha(SIN_SUERTE);
        assertEquals(0, g.tirar(YO, 1).devuelto());
        assertEquals(Rareza.R.devolucion(), g.tirar(YO, 1).devuelto());
        assertEquals(1_000_000 - 2 * GachaService.PRECIO_UNA + Rareza.R.devolucion(), billetera.getSaldo());
    }

    @Test
    public void sinSaldoNoHayCarta() {
        GachaService g = new GachaService(YO, SIN_SUERTE, new Billetera(10, false)::retirar, n -> { });
        assertThrows(IllegalStateException.class, () -> g.tirar(YO, 1));
        assertEquals(0, g.cartasDistintas());
    }

    @Test
    public void lasCartasDeJefeNoSalenEnElGacha() {
        GachaService g = gacha(Azar.semilla(8));
        for (int i = 0; i < 400; i++) {
            g.tirar(YO, 10).cartas().forEach(s -> assertTrue(!s.carta().serie().equals(CatalogoCartas.JEFES)));
        }
        assertEquals(72, g.cartasDistintas());
    }

    @Test
    public void todasLasCartasTienenBonoYLasRarasDanMas() {
        Set<String> ids = new HashSet<>();
        for (CartaGacha c : CatalogoCartas.TODAS) {
            assertTrue("id repetido: " + c.id(), ids.add(c.id()));
            BonoCarta b = BonoCarta.de(c);
            assertTrue(b.valor() > 0);
            assertEquals(b.tipo() == BonoCarta.Tipo.MESA, !b.mesas().isEmpty());
        }
        assertEquals(77, ids.size());
        assertEquals("+3 % ganancias", BonoCarta.corto(carta("cerezo")));
        assertEquals("+10 % ganancias", BonoCarta.corto(carta("telon")));
        assertEquals("Ganas un 15 % más en las dos ruletas.", BonoCarta.largo(carta("ruleta")));
    }

    @Test
    public void laManoSumaSusBonos() {
        GachaService g = gacha(SIN_SUERTE);
        g.importar(Map.of("cantidades", Map.of("telon", 1L, "cerezo", 1L, "dados", 2L, "luna", 1L)));
        assertEquals(0, g.bonoEnMesa(YO, "dados"));
        g.ponerMano(YO, List.of("telon", "cerezo", "dados"));
        assertEquals(13, g.bonoEnMesa(YO, "blackjack"));
        assertEquals(21, g.bonoEnMesa(YO, "dados"));
        assertEquals(0, g.bono(YO, BonoCarta.Tipo.EXPERIENCIA));
    }

    @Test
    public void reglasDeLaMano() {
        GachaService g = gacha(SIN_SUERTE);
        g.importar(Map.of("cantidades", Map.of("telon", 1L, "cerezo", 1L, "dados", 2L, "luna", 1L)));
        assertThrows("no la tienes", IllegalArgumentException.class, () -> g.ponerMano(YO, List.of("fenix")));
        assertThrows("ni con dos copias", IllegalArgumentException.class, () -> g.ponerMano(YO, List.of("dados", "dados")));
        assertThrows("solo tres", IllegalArgumentException.class, () -> g.ponerMano(YO, List.of("telon", "cerezo", "dados", "luna")));
        assertEquals(List.of(), g.mano(YO));
        g.ponerMano(YO, List.of("luna", "dados"));

        GachaService otra = gacha(SIN_SUERTE);
        otra.importar(g.exportar());
        assertEquals("se guarda en la partida", List.of("luna", "dados"), otra.mano(YO));
    }

    private static CartaGacha carta(String id) {
        return CatalogoCartas.TODAS.stream().filter(c -> c.id().equals(id)).findFirst().orElseThrow();
    }
}
