package com.casino.logros;

import com.casino.eventos.EventoRonda;
import com.casino.eventos.ObservadorRondas;
import com.casino.guardado.Datos;
import com.casino.guardado.Guardable;
import com.casino.modelo.ResultadoJuego;

import java.time.Instant;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.LongSupplier;

/**
 * Sistema de logros. Lo que no sale de las rondas (nivel, compras, cartas...) lo pregunta a las
 * fuentes que recibe al crearse. Escucha cada ronda que termina (es un ObservadorRondas), actualiza los
 * contadores del jugador y desbloquea los logros cuyo objetivo ya se alcanzó. Un logro
 * desbloqueado se queda desbloqueado para siempre.
 *
 * Para añadir un logro basta una línea en CATALOGO (y su dibujo en iconoLogro de app.js).
 * Se guarda en la partida.
 */
public class LogrosService implements ObservadorRondas, Guardable {

    public static final String GANADO = "ganado";
    private static final String PREFIJO_VICTORIAS = "victorias:";
    private static final String PREFIJO_MULTIPLO = "multiplo:";

    private static final List<Logro> CATALOGO = List.of(
            // primeros pasos
            new Logro("primera", "Primera victoria", "Gana una partida en cualquier mesa.", "victorias", 1, "victorias"),
            new Logro("dados_3", "Gana 3 veces en los dados",
                    "Vence a la casa en tres partidas de dados.", PREFIJO_VICTORIAS + "dados", 3, "victorias"),
            new Logro("mesas_8", "Vuelta al casino", "Juega en ocho mesas distintas.", "mesas", 8, "mesas"),
            new Logro("partidas_100", "Cliente de la casa", "Juega 100 partidas.", "partidas", 100, "partidas"),
            // dinero
            new Logro("ganar_30k", "Gana 30.000 chelines",
                    "Suma 30.000 chelines de ganancias entre todas tus partidas.", GANADO, 30_000, "chelines"),
            new Logro("ganar_50k", "Gana 50.000 chelines",
                    "Suma 50.000 chelines de ganancias entre todas tus partidas.", GANADO, 50_000, "chelines"),
            new Logro("ganar_250k", "Magnate", "Suma 250.000 chelines de ganancias entre todas tus partidas.", GANADO, 250_000, "chelines"),
            new Logro("golpe_10k", "Golpe maestro", "Gana 10.000 chelines o más en una sola partida.", "mejor", 10_000, "chelines"),
            new Logro("remontada", "Ave fénix", "Usa un cartón de rescate y vuelve a tener 5.000 chelines.", "remontadas", 1, "remontadas"),
            // las mesas
            new Logro("blackjack_10", "Mente fría", "Gana 10 manos de blackjack.", PREFIJO_VICTORIAS + "blackjack", 10, "victorias"),
            new Logro("carreras_5", "Ojo de jinete", "Acierta el caballo ganador 5 veces.", PREFIJO_VICTORIAS + "carreras", 5, "victorias"),
            new Logro("cohete_x10", "Hasta la luna", "Cobra el cohete en ×10 o más.", PREFIJO_MULTIPLO + "crash", 10, "veces tu apuesta"),
            new Logro("slots_x15", "Repique de campanas", "Saca un premio de ×15 o más en la tragamonedas.", PREFIJO_MULTIPLO + "tragamonedas", 15, "veces tu apuesta"),
            new Logro("torre_x24", "Dueño de la torre", "Cobra ×24 o más en la Torre del dragón.", PREFIJO_MULTIPLO + "torre", 24, "veces tu apuesta"),
            new Logro("dragon_koi", "La leyenda era cierta", "Pesca al dragón del estanque.", PREFIJO_MULTIPLO + "pesca", 100, "veces tu apuesta"),
            new Logro("acuario_9", "Estanque completo", "Pesca las nueve especies del estanque.", "peces", 9, "especies"),
            new Logro("racha_5", "En llamas", "Gana 5 partidas seguidas.", "racha", 5, "seguidas"),
            // la casa
            new Logro("nivel_10", "Alto rango", "Llega al nivel 10.", "nivel", 10, "niveles"),
            new Logro("zorro_1", "Más listo que el zorro", "Vence al zorro de la casa en su reto.", "jefes", 1, "zorros"),
            new Logro("almacen_5", "Cliente del almacén", "Compra 5 artículos en la tienda.", "compras", 5, "artículos"),
            new Logro("album_18", "Coleccionista", "Reúne 18 cartas distintas del gacha.", "cartas", 18, "cartas"),
            new Logro("album_48", "Baraja completa", "Reúne las 48 cartas de los doce meses.", "hanafuda", 48, "cartas"),
            new Logro("album_72", "Álbum lleno", "Reúne las 72 cartas del gacha.", "cartas", 72, "cartas"),
            // progreso
            new Logro("arbol_10", "Jardinero", "Compra 10 mejoras en el árbol.", "mejoras", 10, "mejoras"),
            new Logro("maestro_1", "Maestro de la mesa", "Llega a maestría 10 en cualquier mesa.", "maestria", 10, "niveles"),
            new Logro("triple_1", "Todo al tres", "Gana un triple o nada.", "triples", 1, "triples"),
            new Logro("festival_10", "Alma de fiesta", "Gana 10 partidas en mesas de festival.", "festivales", 10, "victorias"),
            // secretos
            new Logro("zorro_amigo", "Amigo del zorro", "Acaricia al zorro 50 veces. Resulta que es un mimoso.", "caricias", 50, "caricias", true));

    private static final int CARICIAS_POR_VEZ = 20;          // la página las manda en grupos

    /** Un logro con el progreso de un jugador. */
    public record Estado(Logro logro, long progreso, boolean desbloqueado, Instant cuando) {}

    private static final class Contadores {
        long ganado;                                         // suma de las ganancias de las rondas ganadas
        long partidas;
        long caricias;                                       // al zorro
        long mejor;                                          // la mayor ganancia de una sola ronda
        final Set<String> mesas = new HashSet<>();           // juegos probados
        final Map<String, Long> victorias = new HashMap<>(); // juego -> partidas ganadas
        final Map<String, Long> multiplos = new HashMap<>(); // juego -> mayor premio en veces lo apostado
        final Set<String> desbloqueados = new HashSet<>();
        final Map<String, Instant> cuando = new HashMap<>();
    }

    private final Map<String, Contadores> porJugador = new HashMap<>();
    private final Map<String, LongSupplier> fuentes;

    public LogrosService(Map<String, LongSupplier> fuentes) {
        this.fuentes = Map.copyOf(fuentes);
    }

    public synchronized long victorias(String jugadorId, String juego) {
        Contadores c = porJugador.get(jugadorId);
        return c == null ? 0 : c.victorias.getOrDefault(juego, 0L);
    }

    public List<Logro> catalogo() {
        return CATALOGO;
    }

    @Override
    public synchronized void alTerminarRonda(EventoRonda e) {
        Contadores c = porJugador.computeIfAbsent(e.jugadorId(), (id) -> new Contadores());

        long ganancia = e.pagado() - e.apostado();
        if (ganancia > 0) c.ganado += ganancia;                       // solo cuenta lo que ganas de más
        if (e.resultado() == ResultadoJuego.Tipo.GANA) c.victorias.merge(e.juegoId(), 1L, Long::sum);

        c.partidas++;
        c.mesas.add(e.juegoId());
        c.mejor = Math.max(c.mejor, ganancia);
        if (e.apostado() > 0) c.multiplos.merge(e.juegoId(), e.pagado() / e.apostado(), Math::max);
        revisar(c, e.momento());
    }

    /** Suma caricias al zorro (ver Zorro en zorro.js) y dice cuántas lleva. */
    public synchronized long acariciar(String jugadorId, int cuantas) {
        if (cuantas < 1) throw new IllegalArgumentException("Falta decir cuántas caricias.");
        Contadores c = porJugador.computeIfAbsent(jugadorId, (id) -> new Contadores());
        c.caricias += Math.min(cuantas, CARICIAS_POR_VEZ);
        revisar(c, Instant.now());
        return c.caricias;
    }

    private void revisar(Contadores c, Instant momento) {
        for (Logro l : CATALOGO) {
            if (!c.desbloqueados.contains(l.id()) && valor(c, l.metrica()) >= l.objetivo()) {
                c.desbloqueados.add(l.id());
                c.cuando.put(l.id(), momento);
            }
        }
    }

    public synchronized List<Estado> estados(String jugadorId) {
        Contadores c = porJugador.computeIfAbsent(jugadorId, (id) -> new Contadores());
        revisar(c, Instant.now());                           // comprar o subir de nivel no pasa por una ronda
        return CATALOGO.stream().map((l) -> {
            long progreso = valor(c, l.metrica());
            boolean hecho = c.desbloqueados.contains(l.id());
            return new Estado(l, progreso, hecho, hecho ? c.cuando.get(l.id()) : null);
        }).toList();
    }

    @Override
    public String clave() { return "logros"; }

    @Override
    public synchronized Map<String, Object> exportar() {
        Map<String, Object> d = new LinkedHashMap<>();
        porJugador.forEach((id, c) -> {
            Map<String, Object> hechos = new LinkedHashMap<>();
            for (String l : c.desbloqueados) hechos.put(l, String.valueOf(c.cuando.get(l)));
            d.put(id, Map.of("ganado", c.ganado, "partidas", c.partidas, "caricias", c.caricias, "mejor", c.mejor, "mesas", List.copyOf(c.mesas),
                    "victorias", c.victorias, "multiplos", c.multiplos, "hechos", hechos));
        });
        return d;
    }

    @Override
    public synchronized void importar(Map<String, Object> datos) {
        porJugador.clear();
        datos.forEach((id, v) -> {
            Map<String, Object> m = Datos.mapa(v);
            Contadores c = new Contadores();
            c.ganado = Datos.largo(m, "ganado", 0);
            Map<String, Object> victorias = Datos.mapa(m.get("victorias"));
            for (String juego : victorias.keySet()) c.victorias.put(juego, Datos.largo(victorias, juego, 0));
            Map<String, Object> multiplos = Datos.mapa(m.get("multiplos"));
            for (String juego : multiplos.keySet()) c.multiplos.put(juego, Datos.largo(multiplos, juego, 0));
            c.mejor = Datos.largo(m, "mejor", 0);
            c.caricias = Math.max(0, Datos.largo(m, "caricias", 0));
            // Las partidas de versiones anteriores no contaban esto: al menos valen las mesas donde ya ganó
            c.partidas = Datos.largo(m, "partidas", c.victorias.values().stream().mapToLong(Long::longValue).sum());
            c.mesas.addAll(c.victorias.keySet());
            c.mesas.addAll(Datos.textos(m, "mesas"));
            Map<String, Object> hechos = Datos.mapa(m.get("hechos"));
            for (String l : hechos.keySet()) {
                c.desbloqueados.add(l);
                c.cuando.put(l, Datos.instante(hechos, l));
            }
            porJugador.put(id, c);
        });
    }

    private long valor(Contadores c, String metrica) {
        LongSupplier fuente = fuentes.get(metrica);
        if (fuente != null) return fuente.getAsLong();
        switch (metrica) {
            case GANADO: return c.ganado;
            case "partidas": return c.partidas;
            case "mejor": return c.mejor;
            case "caricias": return c.caricias;
            case "mesas": return c.mesas.size();
            case "victorias": return c.victorias.values().stream().mapToLong(Long::longValue).sum();
            default: break;
        }
        if (metrica.startsWith(PREFIJO_MULTIPLO)) return c.multiplos.getOrDefault(metrica.substring(PREFIJO_MULTIPLO.length()), 0L);
        if (metrica.startsWith(PREFIJO_VICTORIAS)) {
            return c.victorias.getOrDefault(metrica.substring(PREFIJO_VICTORIAS.length()), 0L);
        }
        return 0;
    }
}
