package com.casino.gacha;

import java.util.List;

import static com.casino.gacha.Rareza.R;
import static com.casino.gacha.Rareza.SR;
import static com.casino.gacha.Rareza.SSR;

/**
 * Las 72 cartas del gacha: la baraja hanafuda completa (12 meses × 4) y dos series propias.
 * Aparte, las cinco cartas de jefe: no salen en el gacha, se ganan en la carrera de jefes.
 * Para añadir una: una línea aquí y su dibujo en HANAFUDA (hanafuda.js o cartas.js), con el mismo id.
 */
final class CatalogoCartas {
    private CatalogoCartas() {}

    private static final String HANAFUDA = "hanafuda", ESPIRITUS = "espiritus", CASINO = "casino";
    static final String JEFES = "jefes";

    static final List<CartaGacha> TODAS = List.of(
            // Las cinco luces
            new CartaGacha("grulla", "Grulla y sol", SSR, HANAFUDA, "Enero, pino"),
            new CartaGacha("telon", "Telón de cerezos", SSR, HANAFUDA, "Marzo, cerezo"),
            new CartaGacha("luna", "Luna llena", SSR, HANAFUDA, "Agosto, susuki"),
            new CartaGacha("viajero", "Viajero de la lluvia", SSR, HANAFUDA, "Noviembre, sauce"),
            new CartaGacha("fenix", "Fénix", SSR, HANAFUDA, "Diciembre, paulonia"),
            // Animales y objetos
            new CartaGacha("ruisenor", "Ruiseñor", SR, HANAFUDA, "Febrero, ciruelo"),
            new CartaGacha("cuco", "Cuco", SR, HANAFUDA, "Abril, glicinia"),
            new CartaGacha("puente", "Puente de ocho tablas", SR, HANAFUDA, "Mayo, iris"),
            new CartaGacha("mariposas", "Mariposas", SR, HANAFUDA, "Junio, peonía"),
            new CartaGacha("jabali", "Jabalí", SR, HANAFUDA, "Julio, trébol"),
            new CartaGacha("gansos", "Gansos salvajes", SR, HANAFUDA, "Agosto, susuki"),
            new CartaGacha("sake", "Copa de sake", SR, HANAFUDA, "Septiembre, crisantemo"),
            new CartaGacha("ciervo", "Ciervo", SR, HANAFUDA, "Octubre, arce"),
            new CartaGacha("golondrina", "Golondrina", SR, HANAFUDA, "Noviembre, sauce"),
            // Cintas
            new CartaGacha("pino_cinta", "Poema del pino", R, HANAFUDA, "Enero, cinta"),
            new CartaGacha("ciruelo", "Ciruelo", R, HANAFUDA, "Febrero, cinta"),
            new CartaGacha("cerezo", "Cerezo", R, HANAFUDA, "Marzo, cinta"),
            new CartaGacha("glicinia_cinta", "Cinta entre glicinias", R, HANAFUDA, "Abril, cinta"),
            new CartaGacha("iris_cinta", "Cinta entre iris", R, HANAFUDA, "Mayo, cinta"),
            new CartaGacha("peonia_cinta", "Cinta de las peonías", R, HANAFUDA, "Junio, cinta"),
            new CartaGacha("trebol_cinta", "Cinta del trébol", R, HANAFUDA, "Julio, cinta"),
            new CartaGacha("crisantemo_cinta", "Cinta del crisantemo", R, HANAFUDA, "Septiembre, cinta"),
            new CartaGacha("arce", "Arce", R, HANAFUDA, "Octubre, cinta"),
            new CartaGacha("sauce", "Sauce", R, HANAFUDA, "Noviembre, cinta"),
            // Flores
            new CartaGacha("pino", "Pino", R, HANAFUDA, "Enero"),
            new CartaGacha("pino_nieve", "Pino nevado", R, HANAFUDA, "Enero"),
            new CartaGacha("ciruelo_blanco", "Ciruelo blanco", R, HANAFUDA, "Febrero"),
            new CartaGacha("ciruelo_noche", "Ciruelo de noche", R, HANAFUDA, "Febrero"),
            new CartaGacha("cerezo_rama", "Rama de cerezo", R, HANAFUDA, "Marzo"),
            new CartaGacha("cerezo_lluvia", "Lluvia de pétalos", R, HANAFUDA, "Marzo"),
            new CartaGacha("glicinia", "Glicinia", R, HANAFUDA, "Abril"),
            new CartaGacha("glicinia_blanca", "Glicinia blanca", R, HANAFUDA, "Abril"),
            new CartaGacha("iris", "Iris", R, HANAFUDA, "Mayo"),
            new CartaGacha("iris_agua", "Iris en el agua", R, HANAFUDA, "Mayo"),
            new CartaGacha("peonia", "Peonía", R, HANAFUDA, "Junio"),
            new CartaGacha("peonia_blanca", "Peonía blanca", R, HANAFUDA, "Junio"),
            new CartaGacha("trebol", "Trébol japonés", R, HANAFUDA, "Julio"),
            new CartaGacha("trebol_noche", "Trébol de noche", R, HANAFUDA, "Julio"),
            new CartaGacha("susuki", "Susuki", R, HANAFUDA, "Agosto"),
            new CartaGacha("susuki_viento", "Susuki al viento", R, HANAFUDA, "Agosto"),
            new CartaGacha("crisantemo", "Crisantemo", R, HANAFUDA, "Septiembre"),
            new CartaGacha("crisantemo_rojo", "Crisantemo rojo", R, HANAFUDA, "Septiembre"),
            new CartaGacha("arce_hojas", "Hojas de arce", R, HANAFUDA, "Octubre"),
            new CartaGacha("arce_rio", "Arce en el río", R, HANAFUDA, "Octubre"),
            new CartaGacha("relampago", "Relámpago", R, HANAFUDA, "Noviembre"),
            new CartaGacha("paulonia", "Paulonia", R, HANAFUDA, "Diciembre"),
            new CartaGacha("paulonia_nieve", "Paulonia nevada", R, HANAFUDA, "Diciembre"),
            new CartaGacha("paulonia_oro", "Paulonia dorada", R, HANAFUDA, "Diciembre"),
            // Serie de los espíritus
            new CartaGacha("fuji", "Monte Fuji al alba", SSR, ESPIRITUS, "Montaña sagrada"),
            new CartaGacha("dragon_nubes", "Dragón de las nubes", SSR, ESPIRITUS, "Trae la lluvia"),
            new CartaGacha("zorro9", "Zorro de nueve colas", SSR, ESPIRITUS, "Mil años de astucia"),
            new CartaGacha("tanuki", "Tanuki", SR, ESPIRITUS, "El tendero de incógnito"),
            new CartaGacha("koi", "Koi remontando el río", SR, ESPIRITUS, "Será dragón"),
            new CartaGacha("oni", "Máscara de oni", SR, ESPIRITUS, "Espanta la mala suerte"),
            new CartaGacha("torii", "Torii sobre el mar", SR, ESPIRITUS, "Puerta de los espíritus"),
            new CartaGacha("daruma", "Daruma", R, ESPIRITUS, "Pide un deseo"),
            new CartaGacha("gato", "Gato de la fortuna", R, ESPIRITUS, "Llama a los clientes"),
            new CartaGacha("farol", "Farol de papel", R, ESPIRITUS, "Luz de festival"),
            new CartaGacha("paraguas", "Paraguas travieso", R, ESPIRITUS, "Salta en la lluvia"),
            new CartaGacha("teru", "Teru teru bozu", R, ESPIRITUS, "Pide buen tiempo"),
            // Serie de la noche de casino
            new CartaGacha("siete", "Siete de la suerte", SSR, CASINO, "Tragamonedas"),
            new CartaGacha("ruleta", "Rueda dorada", SR, CASINO, "Ruleta"),
            new CartaGacha("cohete", "Cohete a la luna", SR, CASINO, "Cohete"),
            new CartaGacha("caballo", "Caballo ganador", SR, CASINO, "Carreras"),
            new CartaGacha("corona", "Corona", SR, CASINO, "Raspa y gana"),
            new CartaGacha("dados", "Par de dados", R, CASINO, "Dados"),
            new CartaGacha("fichas", "Torre de fichas", R, CASINO, "Todas las mesas"),
            new CartaGacha("as", "As de picas", R, CASINO, "Blackjack"),
            new CartaGacha("herradura", "Herradura", R, CASINO, "Amuleto"),
            new CartaGacha("moneda", "Moneda antigua", R, CASINO, "Un chelín de oro"),
            new CartaGacha("cerezas", "Cerezas", R, CASINO, "Tragamonedas"),
            new CartaGacha("trebol4", "Trébol de cuatro hojas", R, CASINO, "Amuleto"),
            // Trofeos de la carrera de jefes
            new CartaGacha("jefe_tanuki", "Tanuki tramposo", SSR, JEFES, "Primer jefe"),
            new CartaGacha("jefe_kappa", "Kappa del río", SSR, JEFES, "Segundo jefe"),
            new CartaGacha("jefe_tengu", "Tengu del viento", SSR, JEFES, "Tercer jefe"),
            new CartaGacha("jefe_oni", "Oni de hierro", SSR, JEFES, "Cuarto jefe"),
            new CartaGacha("jefe_dragon", "Dragón de tormenta", SSR, JEFES, "Último jefe"));
}
