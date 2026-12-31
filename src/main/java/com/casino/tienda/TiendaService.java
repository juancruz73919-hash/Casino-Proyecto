package com.casino.tienda;

import com.casino.guardado.Datos;
import com.casino.guardado.Guardable;

import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.LongConsumer;

/**
 * La tienda: el catálogo, quién tiene qué y la compra. No sabe nada de HTTP ni de la billetera:
 * recibe un "cobrador" (qué hacer para restar dinero; debe lanzar IllegalStateException si no
 * alcanza el saldo, como hace Billetera.retirar).
 *
 * Lo comprado se puede poner y quitar; la página pinta el juego según lo que esté puesto.
 * Las compras se guardan en la partida.
 */
public class TiendaService implements Guardable {

    /** Para añadir un artículo basta una línea aquí (y su icono en iconoArticulo de app.js). */
    private static final List<Articulo> CATALOGO = List.of(
            new Articulo("cartas_moradas", "Cartas moradas", "Cartas",
                    "Un mazo morado con letras doradas para el blackjack.", 2_500),
            new Articulo("dados_dorados", "Dados dorados", "Dados",
                    "Dados bañados en oro para tus tiradas.", 5_000),
            new Articulo("cohete_rojo", "Cohete rojo", "Cohete",
                    "Pinta tu cohete de rojo y despega con estilo.", 3_000));

    public record Resultado(boolean valido, String mensaje, Articulo articulo) {}

    private final LongConsumer cobrador;
    private final Map<String, Set<String>> comprados = new HashMap<>();   // jugador -> ids
    private final Map<String, Set<String>> puestos = new HashMap<>();     // jugador -> ids en uso

    public TiendaService(LongConsumer cobrador) {
        this.cobrador = cobrador;
    }

    @Override
    public String clave() { return "tienda"; }

    @Override
    public synchronized Map<String, Object> exportar() {
        return Map.of("comprados", copiar(comprados), "puestos", copiar(puestos));
    }

    @Override
    public synchronized void importar(Map<String, Object> datos) {
        comprados.clear();
        puestos.clear();
        // Las partidas de la versión 13 guardaban solo lo comprado, sin sección: se carga y queda puesto
        boolean antigua = !datos.containsKey("comprados");
        Map<String, Object> c = antigua ? datos : Datos.mapa(datos.get("comprados"));
        Map<String, Object> p = antigua ? datos : Datos.mapa(datos.get("puestos"));
        for (String id : c.keySet()) {
            comprados.put(id, new HashSet<>(Datos.textos(c, id)));
            Set<String> en = new HashSet<>(Datos.textos(p, id));
            en.retainAll(comprados.get(id));
            puestos.put(id, en);
        }
    }

    private static Map<String, Object> copiar(Map<String, Set<String>> origen) {
        Map<String, Object> d = new HashMap<>();
        origen.forEach((id, articulos) -> d.put(id, List.copyOf(articulos)));
        return d;
    }

    public synchronized boolean lleva(String jugadorId, String articuloId) {
        return puestos.getOrDefault(jugadorId, Set.of()).contains(articuloId);
    }

    /** Pone o quita algo ya comprado. */
    public synchronized void usar(String jugadorId, String articuloId, boolean ponerlo) {
        if (!tiene(jugadorId, articuloId)) throw new IllegalArgumentException("Todavía no tienes ese artículo.");
        Set<String> en = puestos.computeIfAbsent(jugadorId, (id) -> new HashSet<>());
        if (ponerlo) en.add(articuloId); else en.remove(articuloId);
    }

    public List<Articulo> catalogo() {
        return CATALOGO;
    }

    public synchronized boolean tiene(String jugadorId, String articuloId) {
        return comprados.getOrDefault(jugadorId, Set.of()).contains(articuloId);
    }

    public synchronized Resultado comprar(String jugadorId, String articuloId) {
        Articulo articulo = CATALOGO.stream().filter((a) -> a.id().equals(articuloId)).findFirst().orElse(null);
        if (articulo == null) {
            return new Resultado(false, "Ese artículo no existe.", null);
        }
        if (tiene(jugadorId, articulo.id())) {
            return new Resultado(false, "Ya tienes «" + articulo.nombre() + "».", articulo);
        }
        try {
            cobrador.accept(articulo.precio());
        } catch (IllegalStateException e) {                       // saldo insuficiente
            return new Resultado(false, "No tienes saldo suficiente para «" + articulo.nombre() + "».", articulo);
        }
        comprados.computeIfAbsent(jugadorId, (id) -> new HashSet<>()).add(articulo.id());
        usar(jugadorId, articulo.id(), true);                    // recién comprado, se estrena
        return new Resultado(true, "Compraste «" + articulo.nombre() + "».", articulo);
    }
}
