package com.casino.juegos.pesca;

import com.casino.guardado.Datos;
import com.casino.guardado.Guardable;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Los peces que ha pescado el jugador: cuántos de cada especie y el más grande. Se guarda en la partida. */
public class AcuarioService implements RegistroPesca, Guardable {
    private static final class Ficha {
        int cantidad;
        int record;
    }

    private final Map<String, Ficha> fichas = new LinkedHashMap<>();

    @Override
    public synchronized Captura registrar(Pez pez, int cm) {
        Ficha f = fichas.computeIfAbsent(pez.id(), (id) -> new Ficha());
        boolean nueva = f.cantidad == 0 && !pez.id().equals(Pesca.BOTA);
        boolean record = f.cantidad > 0 && cm > f.record && !pez.id().equals(Pesca.BOTA);
        f.cantidad++;
        f.record = Math.max(f.record, cm);
        return new Captura(nueva, record);
    }

    /** Especies distintas, sin contar la bota. */
    public synchronized long especies() {
        return fichas.keySet().stream().filter((id) -> !id.equals(Pesca.BOTA)).count();
    }

    public synchronized Map<String, Object> estado() {
        List<Map<String, Object>> lista = new ArrayList<>();
        for (Pez p : Pesca.ESPECIES) {
            Ficha f = fichas.get(p.id());
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", p.id());
            m.put("nombre", p.nombre());
            m.put("porcentaje", p.porcentaje());
            m.put("probabilidad", Pesca.textoProbabilidad(p));
            m.put("cantidad", f == null ? 0 : f.cantidad);
            m.put("record", f == null ? 0 : f.record);
            lista.add(m);
        }
        return Map.of("especies", lista, "conseguidas", especies(), "total", Pesca.ESPECIES.size() - 1);
    }

    @Override
    public String clave() { return "acuario"; }

    @Override
    public synchronized Map<String, Object> exportar() {
        Map<String, Object> d = new LinkedHashMap<>();
        fichas.forEach((id, f) -> d.put(id, Map.of("cantidad", f.cantidad, "record", f.record)));
        return d;
    }

    @Override
    public synchronized void importar(Map<String, Object> datos) {
        fichas.clear();
        for (Pez p : Pesca.ESPECIES) {
            Map<String, Object> m = Datos.mapa(datos.get(p.id()));
            Ficha f = new Ficha();
            f.cantidad = Datos.entero(m, "cantidad", 0);
            f.record = Datos.entero(m, "record", 0);
            if (f.cantidad > 0) fichas.put(p.id(), f);
        }
    }
}
