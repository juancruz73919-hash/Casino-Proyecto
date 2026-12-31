package com.casino.festival;

import com.casino.aleatorio.GeneradorAleatorio;
import com.casino.guardado.Datos;
import com.casino.guardado.Guardable;
import com.casino.mejoras.MejorasService;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.ToIntFunction;

/**
 * Festivales: cada pocos minutos una mesa al azar entra en fiesta y lo que ganas en ella se multiplica.
 * No hay ningún hilo contando: el estado se pone al día cada vez que alguien pregunta.
 */
public class FestivalService implements Guardable {
    private static final int[] MULTIPLICADORES = {150, 200, 300};    // centésimas
    private static final int[] PESOS = {50, 35, 15};
    public static final Duration DURACION = Duration.ofMinutes(4);
    private static final int PRIMERO_MIN = 45, PRIMERO_MAX = 120;    // segundos hasta el primero al abrir la partida
    private static final int ESPERA_MIN = 180, ESPERA_MAX = 420;     // segundos entre uno y otro
    /** Una partida empezada justo antes del final todavía cobra. */
    private static final Duration GRACIA = Duration.ofSeconds(15);

    private final List<String> juegos;
    private final GeneradorAleatorio azar;
    private final Clock reloj;
    private final ToIntFunction<String> mejora;

    private String juego = "";
    private int centesimas;
    private Instant hasta;           // fin del último festival (null = todavía ninguno)
    private long duracionMs;
    private Instant proximo;

    public FestivalService(List<String> juegos, GeneradorAleatorio azar, Clock reloj, ToIntFunction<String> mejora) {
        this.juegos = List.copyOf(juegos);
        this.azar = azar;
        this.reloj = reloj;
        this.mejora = mejora;
        proximo = reloj.instant().plusSeconds(entre(PRIMERO_MIN, PRIMERO_MAX));
    }

    private int entre(int min, int max) {
        return min + azar.siguienteEntero(max - min + 1);
    }

    private void avanzar() {
        Instant ahora = reloj.instant();
        if (ahora.isBefore(proximo)) return;
        String anterior = juego;
        List<String> posibles = juegos.stream().filter(j -> !j.equals(anterior)).toList();
        juego = posibles.get(azar.siguienteEntero(posibles.size()));
        int tirada = azar.siguienteEntero(100), i = 0;
        while (tirada >= PESOS[i]) tirada -= PESOS[i++];
        centesimas = MULTIPLICADORES[i] + 25 * mejora.applyAsInt(MejorasService.FESTIVAL_MULTI);
        Duration dura = DURACION.plusMinutes(mejora.applyAsInt(MejorasService.FESTIVAL_TIEMPO));
        duracionMs = dura.toMillis();
        hasta = ahora.plus(dura);
        proximo = hasta.plusSeconds(entre(ESPERA_MIN, ESPERA_MAX));
    }

    /** % extra sobre lo que ganas ahora en esa mesa (0 si no está de fiesta). */
    public synchronized int porcentaje(String mesa) {
        avanzar();
        boolean fiesta = hasta != null && mesa.equals(juego) && reloj.instant().isBefore(hasta.plus(GRACIA));
        return fiesta ? centesimas - 100 : 0;
    }

    public synchronized Map<String, Object> estado() {
        avanzar();
        Instant ahora = reloj.instant();
        Map<String, Object> d = new LinkedHashMap<>();
        boolean activo = hasta != null && ahora.isBefore(hasta);
        d.put("activo", activo);
        d.put("juego", activo ? juego : "");
        d.put("centesimas", activo ? centesimas : 100);
        d.put("milisegundos", activo ? Duration.between(ahora, hasta).toMillis() : 0L);
        d.put("duracion", duracionMs);
        d.put("proximo", Duration.between(ahora, proximo).toMillis());
        return d;
    }

    @Override
    public String clave() { return "festival"; }

    @Override
    public synchronized Map<String, Object> exportar() {
        Map<String, Object> d = new LinkedHashMap<>();
        d.put("juego", juego);
        d.put("centesimas", centesimas);
        d.put("duracion", duracionMs);
        d.put("hasta", hasta == null ? "" : hasta.toString());
        d.put("proximo", proximo.toString());
        return d;
    }

    @Override
    public synchronized void importar(Map<String, Object> datos) {
        Instant ahora = reloj.instant();
        juego = Datos.texto(datos, "juego");
        centesimas = Math.min(400, Math.max(100, Datos.entero(datos, "centesimas", 100)));
        duracionMs = Datos.largo(datos, "duracion", 0);
        hasta = Datos.instante(datos, "hasta");
        if (!juegos.contains(juego)) { juego = ""; hasta = null; }
        proximo = Datos.instante(datos, "proximo");
        // Si ya pasó (el casino estuvo cerrado) o el dato no sirve, el siguiente llega dentro de poco
        if (proximo == null || proximo.isBefore(ahora) || proximo.isAfter(ahora.plus(Duration.ofHours(1)))) {
            proximo = ahora.plusSeconds(entre(PRIMERO_MIN, PRIMERO_MAX));
        }
    }
}
