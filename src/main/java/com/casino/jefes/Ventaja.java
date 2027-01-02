package com.casino.jefes;

/** Entre jefe y jefe eliges una de tres. Duran toda la carrera y se suman. */
enum Ventaja {
    CORAZON("Corazón de roble", "+30 de vida máxima, y te curas 30."),
    MUNECA("Muñeca ágil", "Un relanzamiento más en cada turno."),
    FUERZA("Puño de piedra", "Cada golpe hace 10 más de daño."),
    CRITICO("Ojo de halcón", "Uno de cada cinco golpes hace el doble."),
    ESPINAS("Armadura de espinas", "Devuelves la mitad del daño que recibes."),
    SANGRE("Copa roja", "Te curas el 15 % del daño que haces."),
    ESCAMAS("Piel de escamas", "Cada golpe del jefe te quita 5 menos."),
    SEISES("Seises de oro", "Cada seis suma 6 más."),
    ESCALERA("Escalera al cielo", "Las escaleras hacen 25 más."),
    PARES("Gemelos", "Los pares y dobles pares hacen 14 más."),
    FENIX("Pluma de fénix", "Si caes, te levantas una vez con 35 de vida.");

    final String nombre;
    final String texto;

    Ventaja(String nombre, String texto) {
        this.nombre = nombre;
        this.texto = texto;
    }

    String id() { return name().toLowerCase(); }

    static Ventaja de(String id) {
        for (Ventaja v : values()) if (v.id().equals(id)) return v;
        return null;
    }
}
