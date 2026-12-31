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

    /** Mientras no haya cuentas, todo el casino tiene un único jugador. */
    public static final String JUGADOR_UNICO = "jugador-unico";

    public static final String AMULETO_GATO = "amuleto_gato";
    public static final String AMULETO_FAROL = "amuleto_farol";
    public static final String AMULETO_LLAVE = "amuleto_llave";

    /**
     * Para añadir un artículo basta una línea aquí (y su dibujo en iconoArticulo de tienda.js).
     * De cada categoría se lleva puesto uno a la vez.
     */
    private static final List<Articulo> CATALOGO = List.of(
            // cartas y dados
            new Articulo("cartas_moradas", "Cartas moradas", "Cartas", "Un mazo morado con letras doradas para el blackjack.", 2_500),
            new Articulo("cartas_jade", "Cartas de jade", "Cartas", "Verdes, frías y pulidas a mano. Dicen que calman los nervios.", 3_500),
            new Articulo("cartas_noche", "Cartas de medianoche", "Cartas", "Azul noche con letras de plata. Solo se barajan a oscuras.", 4_500),
            new Articulo("dados_dorados", "Dados dorados", "Dados", "Dados bañados en oro para tus tiradas.", 5_000),
            new Articulo("dados_rubi", "Dados de rubí", "Dados", "Tallados de una sola pieza. Pesan más que tu conciencia.", 4_000),
            // cohetes y guantes
            new Articulo("cohete_rojo", "Cohete rojo", "Cohete", "Pinta tu cohete de rojo y despega con estilo.", 3_000),
            new Articulo("cohete_dorado", "Cohete imperial", "Cohete", "Casco de oro y una llama azul que se ve desde la luna.", 8_000),
            new Articulo("guantes_rojos", "Guantes rojos", "Guantes", "Para que se te vea venir desde la otra punta de la mesa.", 1_500),
            new Articulo("guantes_negros", "Guantes negros", "Guantes", "Seda negra con costuras de oro. Muy de película.", 2_500),
            new Articulo("guantes_dorados", "Guantes de oro", "Guantes", "No abrigan nada, pero ¿quién mira eso?", 10_000),
            // cañas para la pesca de koi
            new Articulo("cana_lacada", "Caña lacada", "Caña", "Roja y brillante. Los peces no la distinguen, pero tú sí.", 2_000),
            new Articulo("cana_jade", "Caña de jade", "Caña", "Verde hasta el anzuelo. Pesa lo suyo.", 4_500),
            new Articulo("cana_imperial", "Caña imperial", "Caña", "Hilo de oro y flotador de porcelana. Un poco exagerado.", 9_000),
            // fichas y amuletos
            new Articulo("fichas_sakura", "Fichas de sakura", "Fichas", "Un canto rosa de flor de cerezo para todas tus fichas.", 4_000),
            new Articulo("fichas_neon", "Fichas de neón", "Fichas", "Brillan solas. No preguntes con qué están hechas.", 6_000),
            new Articulo(AMULETO_GATO, "Gato de la fortuna", "Amuleto", "Llévalo puesto y cada partida te da un 25 % más de experiencia.", 6_000),
            new Articulo(AMULETO_FAROL, "Farol encendido", "Amuleto", "Llévalo puesto y la barra de fiebre se llena un 50 % más rápido.", 7_000),
            new Articulo(AMULETO_LLAVE, "Llave maestra", "Amuleto", "Llévala puesta y ganas un cofre cada 8 partidas en vez de 10.", 7_000));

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

    public synchronized int cuantosTiene(String jugadorId) {
        return comprados.getOrDefault(jugadorId, Set.of()).size();
    }

    /** Pone o quita algo ya comprado. Al ponerlo se quita lo que hubiera de la misma categoría. */
    public synchronized void usar(String jugadorId, String articuloId, boolean ponerlo) {
        if (!tiene(jugadorId, articuloId)) throw new IllegalArgumentException("Todavía no tienes ese artículo.");
        Set<String> en = puestos.computeIfAbsent(jugadorId, (id) -> new HashSet<>());
        if (!ponerlo) {
            en.remove(articuloId);
            return;
        }
        String categoria = categoria(articuloId);
        en.removeIf((otro) -> categoria(otro).equals(categoria));
        en.add(articuloId);
    }

    private static String categoria(String articuloId) {
        return CATALOGO.stream().filter((a) -> a.id().equals(articuloId)).map(Articulo::categoria).findFirst().orElse("");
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
