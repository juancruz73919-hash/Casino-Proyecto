package com.casino.misiones;

import com.casino.aleatorio.GeneradorAleatorio;
import com.casino.eventos.EventoRonda;
import com.casino.eventos.ObservadorRondas;
import com.casino.guardado.Datos;
import com.casino.guardado.Guardable;
import com.casino.misiones.Mision.Tipo;

import java.time.Clock;
import java.time.Duration;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.LongConsumer;

/**
 * Tres misiones al día: una de jugar, una de ganar y una especial, siempre de mesas distintas.
 * El premio se cobra a mano; si queda alguno sin cobrar, se paga solo al cambiar el día.
 * Cobrar las tres regala un cofre. Se guarda en la partida.
 */
public class MisionesService implements ObservadorRondas, Guardable {

    /** Cada lista da una de las tres misiones del día. */
    private static final List<List<Mision>> CATALOGO = List.of(
            List.of(
                    new Mision("jugar_dados", "Lanza los dados 5 veces", "dados", Tipo.JUGAR, 5, 300),
                    new Mision("jugar_tragamonedas", "Tira de la palanca 6 veces", "tragamonedas", Tipo.JUGAR, 6, 300),
                    new Mision("jugar_ruleta", "Gira la ruleta de premios 5 veces", "ruleta", Tipo.JUGAR, 5, 300),
                    new Mision("jugar_carreras", "Apuesta en 3 carreras", "carreras", Tipo.JUGAR, 3, 300),
                    new Mision("jugar_pesca", "Lanza el anzuelo 5 veces", "pesca", Tipo.JUGAR, 5, 300),
                    new Mision("jugar_mesas", "Juega en 4 mesas distintas", "", Tipo.MESAS, 4, 400)),
            List.of(
                    new Mision("ganar_blackjack", "Gana 2 manos de blackjack", "blackjack", Tipo.GANAR, 2, 400),
                    new Mision("ganar_dados", "Gana 3 veces en los dados", "dados", Tipo.GANAR, 3, 400),
                    new Mision("ganar_europea", "Acierta 2 veces en la ruleta europea", "ruleta_europea", Tipo.GANAR, 2, 400),
                    new Mision("ganar_carreras", "Acierta el caballo ganador", "carreras", Tipo.GANAR, 1, 400),
                    new Mision("ganar_torre", "Cobra 2 veces en la Torre del dragón", "torre", Tipo.GANAR, 2, 400),
                    new Mision("ganar_cohete", "Retírate a tiempo del cohete 3 veces", "crash", Tipo.GANAR, 3, 400)),
            List.of(
                    new Mision("cohete_x3", "Cobra el cohete en ×3 o más", "crash", Tipo.MULTIPLICAR, 3, 600),
                    new Mision("torre_x4", "Cobra ×4 o más en la Torre del dragón", "torre", Tipo.MULTIPLICAR, 4, 600),
                    new Mision("slots_x5", "Saca un premio de ×5 en la tragamonedas", "tragamonedas", Tipo.MULTIPLICAR, 5, 600),
                    new Mision("seguidas", "Gana 3 partidas seguidas", "", Tipo.SEGUIDAS, 3, 600),
                    new Mision("sumar", "Gana 1.500 chelines sumando partidas", "", Tipo.SUMAR, 1_500, 600)));

    private static final class Encargo {
        final Mision mision;
        long progreso;
        boolean cobrada;
        final Set<String> mesas = new LinkedHashSet<>();

        Encargo(Mision mision) { this.mision = mision; }

        boolean lista() { return progreso >= mision.meta(); }
    }

    public record Cobro(long monto, boolean cofre) {}

    private final String jugadorId;
    private final LongConsumer abonador;
    private final Runnable regalarCofre;
    private final GeneradorAleatorio azar;
    private final Clock reloj;
    private LocalDate dia;
    private List<Encargo> hoy = List.of();

    public MisionesService(String jugadorId, LongConsumer abonador, Runnable regalarCofre, GeneradorAleatorio azar, Clock reloj) {
        this.jugadorId = jugadorId;
        this.abonador = abonador;
        this.regalarCofre = regalarCofre;
        this.azar = azar;
        this.reloj = reloj;
    }

    @Override
    public synchronized void alTerminarRonda(EventoRonda e) {
        if (!jugadorId.equals(e.jugadorId())) return;
        ponerAlDia();
        long ganancia = e.pagado() - e.apostado();
        for (Encargo x : hoy) {
            Mision m = x.mision;
            if (x.lista() || !m.cuenta(e)) continue;
            switch (m.tipo()) {
                case JUGAR -> x.progreso++;
                case GANAR -> { if (ganancia > 0) x.progreso++; }
                case SEGUIDAS -> { if (ganancia > 0) x.progreso++; else if (ganancia < 0) x.progreso = 0; }
                case MULTIPLICAR -> { if (e.pagado() >= m.objetivo() * e.apostado()) x.progreso = 1; }
                case SUMAR -> { if (ganancia > 0) x.progreso += ganancia; }
                case MESAS -> { x.mesas.add(e.juegoId()); x.progreso = x.mesas.size(); }
            }
        }
    }

    public synchronized Cobro cobrar(String id) {
        ponerAlDia();
        Encargo x = hoy.stream().filter(y -> y.mision.id().equals(id)).findFirst()
                .orElseThrow(() -> new IllegalArgumentException("Esa misión no es de hoy."));
        if (x.cobrada) throw new IllegalStateException("Ya cobraste esa misión.");
        if (!x.lista()) throw new IllegalStateException("Esa misión todavía no está cumplida.");
        return pagar(x);
    }

    private Cobro pagar(Encargo x) {
        x.cobrada = true;
        abonador.accept(x.mision.premio());
        boolean todas = hoy.stream().allMatch(y -> y.cobrada);
        if (todas) regalarCofre.run();
        return new Cobro(x.mision.premio(), todas);
    }

    public synchronized Map<String, Object> estado() {
        ponerAlDia();
        List<Map<String, Object>> lista = new ArrayList<>();
        for (Encargo x : hoy) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", x.mision.id());
            m.put("texto", x.mision.texto());
            m.put("juego", x.mision.juego());
            m.put("objetivo", x.mision.meta());
            m.put("progreso", Math.min(x.progreso, x.mision.meta()));
            m.put("premio", x.mision.premio());
            m.put("lista", x.lista());
            m.put("cobrada", x.cobrada);
            lista.add(m);
        }
        Map<String, Object> d = new LinkedHashMap<>();
        d.put("misiones", lista);
        d.put("segundos", Duration.between(reloj.instant(), dia.plusDays(1).atStartOfDay(reloj.getZone()).toInstant()).toSeconds());
        return d;
    }

    /** Si cambió el día, paga lo cumplido sin cobrar y reparte tres misiones nuevas. */
    private void ponerAlDia() {
        LocalDate fecha = LocalDate.now(reloj);
        if (fecha.equals(dia)) return;
        for (Encargo x : hoy) if (x.lista() && !x.cobrada) pagar(x);
        List<Encargo> nuevas = new ArrayList<>();
        Set<String> usados = new LinkedHashSet<>();
        for (List<Mision> grupo : CATALOGO) {
            List<Mision> posibles = grupo.stream().filter(m -> m.juego().isEmpty() || !usados.contains(m.juego())).toList();
            Mision m = posibles.get(azar.siguienteEntero(posibles.size()));
            usados.add(m.juego());
            nuevas.add(new Encargo(m));
        }
        dia = fecha;
        hoy = nuevas;
    }

    @Override
    public String clave() { return "misiones"; }

    @Override
    public synchronized Map<String, Object> exportar() {
        List<Map<String, Object>> lista = new ArrayList<>();
        for (Encargo x : hoy) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", x.mision.id());
            m.put("progreso", x.progreso);
            m.put("cobrada", x.cobrada ? 1 : 0);
            m.put("mesas", List.copyOf(x.mesas));
            lista.add(m);
        }
        Map<String, Object> d = new LinkedHashMap<>();
        d.put("dia", dia == null ? "" : dia.toString());
        d.put("lista", lista);
        return d;
    }

    @Override
    public synchronized void importar(Map<String, Object> datos) {
        List<Encargo> leidas = new ArrayList<>();
        if (datos.get("lista") instanceof List<?> l) {
            for (Object o : l) {
                Map<String, Object> m = Datos.mapa(o);
                String id = Datos.texto(m, "id");
                CATALOGO.stream().flatMap(List::stream).filter(x -> x.id().equals(id)).findFirst().ifPresent(mision -> {
                    Encargo x = new Encargo(mision);
                    x.progreso = Datos.largo(m, "progreso", 0);
                    x.cobrada = Datos.largo(m, "cobrada", 0) == 1;
                    x.mesas.addAll(Datos.textos(m, "mesas"));
                    leidas.add(x);
                });
            }
        }
        boolean completas = leidas.size() == CATALOGO.size();     // partida nueva o anterior a las misiones: se reparten otras
        hoy = completas ? leidas : List.of();
        dia = completas ? Datos.fecha(datos, "dia") : null;
    }
}
