package com.casino.gacha;

import com.casino.aleatorio.GeneradorAleatorio;
import com.casino.guardado.Datos;
import com.casino.guardado.Guardable;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.LongConsumer;

/**
 * El gacha: pagas chelines y te salen cartas hanafuda al azar para tu álbum.
 * No sabe nada de HTTP ni de la billetera: recibe qué hacer para cobrar (debe lanzar
 * IllegalStateException si no alcanza el saldo) y para abonar.
 *
 * Reglas:
 *  - Probabilidades: las de {@link Rareza} (R 80%, SR 17%, SSR 3%).
 *  - Piedad: como mucho cada GARANTIA_SR cartas sale una épica (SR) o mejor, y cada GARANTIA_SSR
 *    una especial (SSR). Los contadores se guardan y vuelven a cero al salir esa rareza, con o sin
 *    ayuda. Por eso una tirada de 10 siempre trae al menos una SR.
 *  - Una carta repetida devuelve parte de lo pagado, según su rareza.
 *
 * El álbum se guarda en la partida (de un solo jugador).
 */
public class GachaService implements Guardable {
    public static final long PRECIO_UNA = 300;
    public static final long PRECIO_DIEZ = 2_700;
    public static final int GARANTIA_SR = 10;
    public static final int GARANTIA_SSR = 40;

    /** Para añadir una carta: una línea aquí y su dibujo en HANAFUDA (hanafuda.js). */
    private static final List<CartaGacha> CATALOGO = List.of(
            // Las cinco luces: las cartas más valiosas de la baraja hanafuda
            new CartaGacha("grulla", "Grulla y sol", Rareza.SSR, "Enero, pino"),
            new CartaGacha("telon", "Telón de cerezos", Rareza.SSR, "Marzo, cerezo"),
            new CartaGacha("luna", "Luna llena", Rareza.SSR, "Agosto, susuki"),
            new CartaGacha("viajero", "Viajero de la lluvia", Rareza.SSR, "Noviembre, sauce"),
            new CartaGacha("fenix", "Fénix", Rareza.SSR, "Diciembre, paulonia"),
            // Cartas con animales y objetos
            new CartaGacha("ruisenor", "Ruiseñor", Rareza.SR, "Febrero, ciruelo"),
            new CartaGacha("puente", "Puente de ocho tablas", Rareza.SR, "Mayo, iris"),
            new CartaGacha("mariposas", "Mariposas", Rareza.SR, "Junio, peonía"),
            new CartaGacha("gansos", "Gansos salvajes", Rareza.SR, "Agosto, susuki"),
            new CartaGacha("sake", "Copa de sake", Rareza.SR, "Septiembre, crisantemo"),
            // Flores y cintas
            new CartaGacha("pino", "Pino", Rareza.R, "Enero"),
            new CartaGacha("ciruelo", "Ciruelo", Rareza.R, "Febrero"),
            new CartaGacha("cerezo", "Cerezo", Rareza.R, "Marzo"),
            new CartaGacha("glicinia", "Glicinia", Rareza.R, "Abril"),
            new CartaGacha("susuki", "Susuki", Rareza.R, "Agosto"),
            new CartaGacha("arce", "Arce", Rareza.R, "Octubre"),
            new CartaGacha("sauce", "Sauce", Rareza.R, "Noviembre"),
            new CartaGacha("paulonia", "Paulonia", Rareza.R, "Diciembre"));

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

    public GachaService(String jugadorId, GeneradorAleatorio generador, LongConsumer cobrador, LongConsumer abonador) {
        this.jugadorId = jugadorId;
        this.generador = generador;
        this.cobrador = cobrador;
        this.abonador = abonador;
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
        for (CartaGacha c : CATALOGO) {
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

    public synchronized long cartasDistintas() {
        return album(jugadorId).cantidades.size();
    }

    public List<CartaGacha> catalogo() {
        return CATALOGO;
    }

    public synchronized int cantidad(String jugadorId, String cartaId) {
        return album(jugadorId).cantidades.getOrDefault(cartaId, 0);
    }

    public synchronized String equipada(String jugadorId) {
        return album(jugadorId).equipada;
    }

    /** Cuántas tiradas faltan, como mucho, para una SSR segura. */
    public synchronized int faltanParaSsr(String jugadorId) {
        return GARANTIA_SSR - album(jugadorId).sinSsr;
    }

    /** Cuántas cartas faltan, como mucho, para una SR o mejor. */
    public synchronized int faltanParaSr(String jugadorId) {
        return GARANTIA_SR - album(jugadorId).sinSr;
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
        Salida s = sacarCarta(album(jugadorId));
        if (s.devuelve() > 0) {
            abonador.accept(s.devuelve());
        }
        return s;
    }

    /** Sortea una carta, aplica la piedad si toca y la guarda en el álbum. No mueve dinero. */
    private Salida sacarCarta(Album album) {
        Rareza suerte = sortearRareza();
        Rareza rareza = suerte;
        if (album.sinSsr >= GARANTIA_SSR - 1) {
            rareza = Rareza.SSR;
        } else if (album.sinSr >= GARANTIA_SR - 1 && suerte == Rareza.R) {
            rareza = Rareza.SR;
        }
        album.sinSr = rareza == Rareza.R ? album.sinSr + 1 : 0;
        album.sinSsr = rareza == Rareza.SSR ? 0 : album.sinSsr + 1;

        CartaGacha carta = sortearCarta(rareza);
        boolean nueva = album.cantidades.merge(carta.id(), 1, Integer::sum) == 1;
        return new Salida(carta, nueva, nueva ? 0 : rareza.devolucion(), rareza != suerte);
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
        if (tirada < Rareza.SSR.peso()) return Rareza.SSR;
        if (tirada < Rareza.SSR.peso() + Rareza.SR.peso()) return Rareza.SR;
        return Rareza.R;
    }

    private CartaGacha sortearCarta(Rareza rareza) {
        List<CartaGacha> posibles = CATALOGO.stream().filter(c -> c.rareza() == rareza).toList();
        return posibles.get(generador.siguienteEntero(posibles.size()));
    }

    private Album album(String jugadorId) {
        return albumes.computeIfAbsent(jugadorId, id -> new Album());
    }
}
