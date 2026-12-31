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

/**
 * Sistema de logros. Escucha cada ronda que termina (es un ObservadorRondas), actualiza los
 * contadores del jugador y desbloquea los logros cuyo objetivo ya se alcanzó. Un logro
 * desbloqueado se queda desbloqueado para siempre.
 *
 * Para añadir un logro basta una línea en CATALOGO (y su icono en iconoLogro de app.js).
 * Se guarda en la partida.
 */
public class LogrosService implements ObservadorRondas, Guardable {

    public static final String GANADO = "ganado";
    private static final String PREFIJO_VICTORIAS = "victorias:";

    private static final List<Logro> CATALOGO = List.of(
            new Logro("ganar_30k", "Gana 30.000 chelines",
                    "Suma 30.000 chelines de ganancias entre todas tus partidas.", GANADO, 30_000, "chelines"),
            new Logro("ganar_50k", "Gana 50.000 chelines",
                    "Suma 50.000 chelines de ganancias entre todas tus partidas.", GANADO, 50_000, "chelines"),
            new Logro("dados_3", "Gana 3 veces en los dados",
                    "Vence a la casa en tres partidas de dados.", PREFIJO_VICTORIAS + "dados", 3, "victorias"));

    /** Un logro con el progreso de un jugador. */
    public record Estado(Logro logro, long progreso, boolean desbloqueado, Instant cuando) {}

    private static final class Contadores {
        long ganado;                                         // suma de las ganancias de las rondas ganadas
        final Map<String, Long> victorias = new HashMap<>(); // juego -> partidas ganadas
        final Set<String> desbloqueados = new HashSet<>();
        final Map<String, Instant> cuando = new HashMap<>();
    }

    private final Map<String, Contadores> porJugador = new HashMap<>();

    public List<Logro> catalogo() {
        return CATALOGO;
    }

    @Override
    public synchronized void alTerminarRonda(EventoRonda e) {
        Contadores c = porJugador.computeIfAbsent(e.jugadorId(), (id) -> new Contadores());

        long ganancia = e.pagado() - e.apostado();
        if (ganancia > 0) c.ganado += ganancia;                       // solo cuenta lo que ganas de más
        if (e.resultado() == ResultadoJuego.Tipo.GANA) c.victorias.merge(e.juegoId(), 1L, Long::sum);

        for (Logro l : CATALOGO) {
            if (!c.desbloqueados.contains(l.id()) && valor(c, l.metrica()) >= l.objetivo()) {
                c.desbloqueados.add(l.id());
                c.cuando.put(l.id(), e.momento());
            }
        }
    }

    public synchronized List<Estado> estados(String jugadorId) {
        Contadores c = porJugador.get(jugadorId);
        return CATALOGO.stream().map((l) -> {
            long progreso = c == null ? 0 : valor(c, l.metrica());
            boolean hecho = c != null && c.desbloqueados.contains(l.id());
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
            d.put(id, Map.of("ganado", c.ganado, "victorias", c.victorias, "hechos", hechos));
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
            Map<String, Object> hechos = Datos.mapa(m.get("hechos"));
            for (String l : hechos.keySet()) {
                c.desbloqueados.add(l);
                c.cuando.put(l, Datos.instante(hechos, l));
            }
            porJugador.put(id, c);
        });
    }

    private static long valor(Contadores c, String metrica) {
        if (metrica.equals(GANADO)) return c.ganado;
        if (metrica.startsWith(PREFIJO_VICTORIAS)) {
            return c.victorias.getOrDefault(metrica.substring(PREFIJO_VICTORIAS.length()), 0L);
        }
        return 0;
    }
}
