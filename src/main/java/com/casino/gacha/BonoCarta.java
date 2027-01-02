package com.casino.gacha;

import java.util.List;
import java.util.Map;

/**
 * La ventaja que da una carta cuando la llevas en la mano. El tipo sale de la carta (en la baraja hanafuda,
 * de su mes) y el tamaño, de su rareza. Las cartas de jefe son las más fuertes.
 *
 * Aquí están los números y los textos. Lo que HACE cada bono está en RecompensasService.
 *
 * @param mesas solo para MESA: ids de los juegos que mejora
 */
public record BonoCarta(Tipo tipo, int valor, List<String> mesas) {

    /** Valores en %, en este orden: R, SR, SSR y carta de jefe. */
    public enum Tipo {
        GANANCIAS("+%d %% ganancias", "Ganas un %d %% más en todas las mesas.", 3, 5, 10, 12),
        EXPERIENCIA("+%d %% EXP", "Cada partida da un %d %% más de experiencia.", 10, 20, 40, 50),
        FIEBRE("+%d %% fiebre", "La barra de fiebre se llena un %d %% más rápido.", 10, 20, 40, 50),
        COFRES("+%d %% cofres", "Los cofres traen un %d %% más de chelines.", 10, 25, 50, 65),
        BOTE("+%d %% bote", "Tienes un %d %% más de opciones de llevarte el bote.", 25, 60, 150, 200),
        CONSUELO("%d %% de vuelta", "Recuperas el %d %% de lo que pierdes en cada partida.", 2, 3, 6, 8),
        MESA("+%d %% en %s", "Ganas un %d %% más en %s.", 8, 15, 25, 30);

        private final String corto;
        private final String largo;
        private final int[] valores;

        Tipo(String corto, String largo, int... valores) {
            this.corto = corto;
            this.largo = largo;
            this.valores = valores;
        }
    }

    /** Dos meses por tipo: la baraja completa reparte los seis bonos generales por igual. */
    private static final Map<String, Tipo> POR_MES = Map.ofEntries(
            Map.entry("Enero", Tipo.EXPERIENCIA), Map.entry("Febrero", Tipo.COFRES), Map.entry("Marzo", Tipo.GANANCIAS),
            Map.entry("Abril", Tipo.BOTE), Map.entry("Mayo", Tipo.CONSUELO), Map.entry("Junio", Tipo.FIEBRE),
            Map.entry("Julio", Tipo.GANANCIAS), Map.entry("Agosto", Tipo.EXPERIENCIA), Map.entry("Septiembre", Tipo.COFRES),
            Map.entry("Octubre", Tipo.FIEBRE), Map.entry("Noviembre", Tipo.CONSUELO), Map.entry("Diciembre", Tipo.BOTE));

    private static final Map<String, Tipo> POR_CARTA = Map.ofEntries(
            Map.entry("fuji", Tipo.EXPERIENCIA), Map.entry("dragon_nubes", Tipo.FIEBRE), Map.entry("zorro9", Tipo.GANANCIAS),
            Map.entry("tanuki", Tipo.COFRES), Map.entry("oni", Tipo.CONSUELO), Map.entry("torii", Tipo.EXPERIENCIA),
            Map.entry("daruma", Tipo.CONSUELO), Map.entry("gato", Tipo.GANANCIAS), Map.entry("farol", Tipo.FIEBRE),
            Map.entry("paraguas", Tipo.BOTE), Map.entry("teru", Tipo.COFRES),
            Map.entry("fichas", Tipo.GANANCIAS), Map.entry("moneda", Tipo.COFRES), Map.entry("trebol4", Tipo.BOTE),
            Map.entry("jefe_tanuki", Tipo.COFRES), Map.entry("jefe_kappa", Tipo.CONSUELO),
            Map.entry("jefe_oni", Tipo.FIEBRE), Map.entry("jefe_dragon", Tipo.GANANCIAS));

    private record Mesa(String nombre, List<String> ids) {}

    private static final Map<String, Mesa> POR_MESA = Map.ofEntries(
            Map.entry("koi", new Mesa("la pesca", List.of("pesca"))),
            Map.entry("siete", new Mesa("las tragamonedas", List.of("tragamonedas"))),
            Map.entry("cerezas", new Mesa("las tragamonedas", List.of("tragamonedas"))),
            Map.entry("ruleta", new Mesa("las dos ruletas", List.of("ruleta", "ruleta_europea"))),
            Map.entry("cohete", new Mesa("el cohete", List.of("crash"))),
            Map.entry("caballo", new Mesa("las carreras", List.of("carreras"))),
            Map.entry("herradura", new Mesa("las carreras", List.of("carreras"))),
            Map.entry("corona", new Mesa("el raspa", List.of("raspa"))),
            Map.entry("dados", new Mesa("los dados", List.of("dados"))),
            Map.entry("as", new Mesa("el blackjack", List.of("blackjack"))),
            Map.entry("jefe_tengu", new Mesa("la torre", List.of("torre"))));

    public static BonoCarta de(CartaGacha c) {
        int fuerza = c.serie().equals(CatalogoCartas.JEFES) ? 3 : c.rareza().ordinal();
        Mesa mesa = POR_MESA.get(c.id());
        if (mesa != null) return new BonoCarta(Tipo.MESA, Tipo.MESA.valores[fuerza], mesa.ids());
        Tipo tipo = POR_CARTA.get(c.id());
        if (tipo == null) tipo = POR_MES.get(c.mes().split(",")[0]);
        if (tipo == null) throw new IllegalStateException("La carta " + c.id() + " no tiene bono: añádela en BonoCarta.");
        return new BonoCarta(tipo, tipo.valores[fuerza], List.of());
    }

    /** "+10 % EXP": para el álbum. */
    static String corto(CartaGacha c) {
        return escribir(c, de(c).tipo.corto);
    }

    /** La frase completa: para la carta en grande. */
    static String largo(CartaGacha c) {
        return escribir(c, de(c).tipo.largo);
    }

    private static String escribir(CartaGacha c, String formato) {
        Mesa mesa = POR_MESA.get(c.id());
        return mesa == null ? String.format(formato, de(c).valor) : String.format(formato, de(c).valor, mesa.nombre());
    }
}
