package com.casino.gacha;

import com.casino.aleatorio.GeneradorAleatorio;
import com.casino.guardado.Datos;
import com.casino.guardado.Guardable;
import com.casino.mejoras.MejorasService;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.LongConsumer;
import java.util.function.ToIntFunction;

/**
 * El gacha: pagas chelines y te salen cartas hanafuda al azar para tu álbum.
 * No sabe nada de HTTP ni de la billetera: recibe qué hacer para cobrar (debe lanzar
 * IllegalStateException si no alcanza el saldo) y para abonar.
 *
 * Reglas:
 *  - Probabilidades: las de {@link Rareza} (R 80%, SR 17%, SSR 3%). La mejora Buena estrella pasa puntos de R a SSR.
 *  - Piedad: como mucho cada GARANTIA_SR cartas sale una épica (SR) o mejor, y cada GARANTIA_SSR
 *    una especial (SSR). Los contadores se guardan y vuelven a cero al salir esa rareza, con o sin
 *    ayuda. Por eso una tirada de 10 siempre trae al menos una SR. El árbol de mejoras acorta las dos.
 *  - Una carta repetida devuelve parte de lo pagado, según su rareza.
 *
 * El álbum se guarda en la partida (de un solo jugador).
 */
public class GachaService implements Guardable {
    public static final long PRECIO_UNA = 300;
    public static final long PRECIO_DIEZ = 2_700;
    public static final int GARANTIA_SR = 10;
    public static final int GARANTIA_SSR = 40;

    /**
     * Una carta recién salida. nueva = no la tenías; si no, devuelve = chelines recuperados.
     * piedad = no salió por suerte, sino por la garantía.
     */
    public record Salida(CartaGacha carta, boolean nueva, long devuelve, boolean piedad) {}

    public record Tirada(List<Salida> cartas, long costo, long devuelto) {}

    private static final class Album {
        final Map<String, Integer> cantidades = new HashMap<>();
        int sinSr;             // cartas seguidas sin una SR o mejor
        int sinSsr;            // cartas seguidas sin una SSR
        String equipada = "";  // carta usada como dorso en el blackjack ("" = el normal)
    }

    private final String jugadorId;
    private final GeneradorAleatorio generador;
    private final LongConsumer cobrador;
    private final LongConsumer abonador;
    private final Map<String, Album> albumes = new HashMap<>();
    private ToIntFunction<String> mejora = (id) -> 0;        // nivel de cada mejora del árbol

    public GachaService(String jugadorId, GeneradorAleatorio generador, LongConsumer cobrador, LongConsumer abonador) {
        this.jugadorId = jugadorId;
        this.generador = generador;
        this.cobrador = cobrador;
        this.abonador = abonador;
    }

    public void conectarMejoras(ToIntFunction<String> mejora) {
        this.mejora = mejora;
    }

    /** Cada cuántas cartas, como mucho, sale una SR o mejor (con las mejoras compradas). */
    public int garantiaSr() {
        return GARANTIA_SR - mejora.applyAsInt(MejorasService.PIEDAD_SR);
    }

    public int garantiaSsr() {
        return GARANTIA_SSR - 5 * mejora.applyAsInt(MejorasService.PIEDAD_SSR);
    }

    /** Probabilidad de cada rareza, en %. */
    public int probabilidad(Rareza r) {
        int estrella = mejora.applyAsInt(MejorasService.SUERTE);
        return r == Rareza.SSR ? r.peso() + estrella : r == Rareza.R ? r.peso() - estrella : r.peso();
    }

    @Override
    public String clave() { return "gacha"; }

    @Override
    public synchronized Map<String, Object> exportar() {
        Album a = album(jugadorId);
        Map<String, Object> d = new LinkedHashMap<>();
        d.put("cantidades", new LinkedHashMap<>(a.cantidades));
        d.put("sinSr", a.sinSr);
        d.put("sinSsr", a.sinSsr);
        d.put("equipada", a.equipada);
        return d;
    }

    @Override
    public synchronized void importar(Map<String, Object> datos) {
        Album a = new Album();
        Map<String, Object> cantidades = Datos.mapa(datos.get("cantidades"));
        for (CartaGacha c : CatalogoCartas.TODAS) {
            int n = Datos.entero(cantidades, c.id(), 0);
            if (n > 0) a.cantidades.put(c.id(), n);
        }
        a.sinSr = Math.min(GARANTIA_SR - 1, Datos.entero(datos, "sinSr", 0));
        a.sinSsr = Math.min(GARANTIA_SSR - 1, Datos.entero(datos, "sinSsr", 0));
        String equipada = Datos.texto(datos, "equipada");
        a.equipada = a.cantidades.containsKey(equipada) ? equipada : "";
        albumes.clear();
        albumes.put(jugadorId, a);
    }

    /** Solo las que salen del gacha: las de jefe se cuentan aparte. */
    public synchronized long cartasDistintas() {
        return album(jugadorId).cantidades.keySet().stream().filter(id -> !id.startsWith("jefe_")).count();
    }

    public synchronized long cartasDe(String serie) {
        return CatalogoCartas.TODAS.stream().filter(c -> c.serie().equals(serie) && album(jugadorId).cantidades.containsKey(c.id())).count();
    }

    public List<CartaGacha> catalogo() {
        return CatalogoCartas.TODAS;
    }

    public synchronized int cantidad(String jugadorId, String cartaId) {
        return album(jugadorId).cantidades.getOrDefault(cartaId, 0);
    }

    public synchronized String equipada(String jugadorId) {
        return album(jugadorId).equipada;
    }

    /** Cuántas tiradas faltan, como mucho, para una SSR segura. */
    public synchronized int faltanParaSsr(String jugadorId) {
        return Math.max(1, garantiaSsr() - album(jugadorId).sinSsr);
    }

    /** Cuántas cartas faltan, como mucho, para una SR o mejor. */
    public synchronized int faltanParaSr(String jugadorId) {
        return Math.max(1, garantiaSr() - album(jugadorId).sinSr);
    }

    public synchronized Tirada tirar(String jugadorId, int veces) {
        long costo = switch (veces) {
            case 1 -> PRECIO_UNA;
            case 10 -> PRECIO_DIEZ;
            default -> throw new IllegalArgumentException("Solo se puede tirar 1 o 10 veces.");
        };
        try {
            cobrador.accept(costo);
        } catch (IllegalStateException e) {
            throw new IllegalStateException("No te alcanza el saldo para esta tirada.");
        }

        Album album = album(jugadorId);
        List<Salida> cartas = new ArrayList<>();
        long devuelto = 0;
        for (int i = 0; i < veces; i++) {
            Salida s = sacarCarta(album);
            devuelto += s.devuelve();
            cartas.add(s);
        }
        if (devuelto > 0) {
            abonador.accept(devuelto);
        }
        return new Tirada(List.copyOf(cartas), costo, devuelto);
    }

    /** Una carta de regalo (la dan los cofres). Cuenta para la piedad como cualquier otra. */
    public synchronized Salida tirarGratis(String jugadorId) {
        return tirarGratis(jugadorId, Rareza.R);
    }

    /** Igual, pero la carta es de esa rareza o mejor (los cofres SSR). */
    public synchronized Salida tirarGratis(String jugadorId, Rareza minima) {
        Salida s = sacarCarta(album(jugadorId), minima);
        if (s.devuelve() > 0) {
            abonador.accept(s.devuelve());
        }
        return s;
    }

    /** Sortea una carta, aplica la piedad si toca y la guarda en el álbum. No mueve dinero. */
    private Salida sacarCarta(Album album) {
        return sacarCarta(album, Rareza.R);
    }

    private Salida sacarCarta(Album album, Rareza minima) {
        Rareza suerte = sortearRareza();
        if (suerte.compareTo(minima) < 0) suerte = minima;      // R < SR < SSR
        Rareza rareza = suerte;
        if (album.sinSsr >= garantiaSsr() - 1) {
            rareza = Rareza.SSR;
        } else if (album.sinSr >= garantiaSr() - 1 && suerte == Rareza.R) {
            rareza = Rareza.SR;
        }
        album.sinSr = rareza == Rareza.R ? album.sinSr + 1 : 0;
        album.sinSsr = rareza == Rareza.SSR ? 0 : album.sinSsr + 1;

        CartaGacha carta = sortearCarta(rareza);
        boolean nueva = album.cantidades.merge(carta.id(), 1, Integer::sum) == 1;
        return new Salida(carta, nueva, nueva ? 0 : rareza.devolucion(), rareza != suerte);
    }

    /** Entrega una carta concreta que no sale en el gacha. Devuelve false si ya la tenías. */
    public synchronized boolean regalar(String jugadorId, String cartaId) {
        return album(jugadorId).cantidades.putIfAbsent(cartaId, 1) == null;
    }

    /** Usa una carta del álbum como dorso de la baraja. Con "" se vuelve al dorso normal. */
    public synchronized void equipar(String jugadorId, String cartaId) {
        if (!cartaId.isEmpty() && cantidad(jugadorId, cartaId) == 0) {
            throw new IllegalArgumentException("Todavía no tienes esa carta.");
        }
        album(jugadorId).equipada = cartaId;
    }

    private Rareza sortearRareza() {
        int tirada = generador.siguienteEntero(100);
        if (tirada < probabilidad(Rareza.SSR)) return Rareza.SSR;
        if (tirada < probabilidad(Rareza.SSR) + probabilidad(Rareza.SR)) return Rareza.SR;
        return Rareza.R;
    }

    private CartaGacha sortearCarta(Rareza rareza) {
        List<CartaGacha> posibles = CatalogoCartas.TODAS.stream().filter(c -> c.rareza() == rareza && !c.serie().equals(CatalogoCartas.JEFES)).toList();
        return posibles.get(generador.siguienteEntero(posibles.size()));
    }

    private Album album(String jugadorId) {
        return albumes.computeIfAbsent(jugadorId, id -> new Album());
    }
}
