package com.casino.jefes;

/**
 * Los cinco jefes, del más fácil al más difícil. El truco de cada uno está en CarreraJefes.
 * pago: por cuánto se multiplica la entrada si te retiras tras vencerlo, en centésimas.
 */
enum Jefe {
    TANUKI("Tanuki", "El tendero tramposo", "Cada tres turnos se queda dormido y no ataca.", 150, 15, 34, 60, 0, 0),
    KAPPA("Kappa", "El guardián del río", "Se cura 10 cada turno, salvo que le pegues con un trío o algo mejor.", 150, 17, 36, 110, 0, 0),
    TENGU("Tengu", "El maestro del viento", "Un turno sí y otro no, su viento te quita un relanzamiento.", 175, 18, 38, 180, 1, 1),
    ONI("Oni", "El demonio de hierro", "Cuando le queda menos de un tercio de vida, pega el doble.", 195, 18, 36, 300, 1, 2),
    DRAGON("Dragón", "El señor de la tormenta", "Congela uno de tus dados cada turno. A media vida se enfurece: pega más fuerte y los pares le hacen la mitad.", 220, 19, 39, 800, 2, 3);

    final String nombre;
    final String apodo;
    final String regla;
    final int vida;
    final int golpeMinimo;
    final int golpeMaximo;
    final int pago;
    final int cofres;
    final int tiradas;

    Jefe(String nombre, String apodo, String regla, int vida, int golpeMinimo, int golpeMaximo, int pago, int cofres, int tiradas) {
        this.nombre = nombre;
        this.apodo = apodo;
        this.regla = regla;
        this.vida = vida;
        this.golpeMinimo = golpeMinimo;
        this.golpeMaximo = golpeMaximo;
        this.pago = pago;
        this.cofres = cofres;
        this.tiradas = tiradas;
    }

    String id() { return name().toLowerCase(); }

    /** La carta exclusiva que da la primera vez que lo vences (ver CatalogoCartas). */
    String carta() { return "jefe_" + id(); }
}
