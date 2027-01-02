package com.casino.recompensas;

import com.casino.aleatorio.GeneradorAleatorio;
import com.casino.gacha.Rareza;
import com.casino.guardado.Datos;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * El rango de los cofres: R, SR o SSR, como en el gacha. Se sortea al abrirlos y tiene su propia piedad:
 * uno de cada CADA_SR es SR o mejor y uno de cada CADA_SSR es SSR, por mala que sea la suerte.
 * Todos traen chelines; la carta es probable en los R y los SR, y segura en los SSR.
 */
class Cofres {

    static final int CADA_SR = 6;
    static final int CADA_SSR = 30;

    /** probabilidad en %, los premios en chelines con su peso y el % de traer carta. */
    private enum Rango {
        R(Rareza.R, 73, new long[] {200, 300, 500}, new int[] {55, 30, 15}, 20, Rareza.R),
        SR(Rareza.SR, 22, new long[] {600, 900, 1_600}, new int[] {50, 35, 15}, 40, Rareza.R),
        SSR(Rareza.SSR, 5, new long[] {3_000, 5_000, 10_000}, new int[] {65, 25, 10}, 100, Rareza.SR);

        final Rareza rareza;
        final int probabilidad;
        final long[] premios;
        final int[] pesos;
        final int conCarta;
        final Rareza cartaMinima;

        Rango(Rareza rareza, int probabilidad, long[] premios, int[] pesos, int conCarta, Rareza cartaMinima) {
            this.rareza = rareza;
            this.probabilidad = probabilidad;
            this.premios = premios;
            this.pesos = pesos;
            this.conCarta = conCarta;
            this.cartaMinima = cartaMinima;
        }
    }

    /** Lo que había dentro. cartaMinima es null si no trae carta. */
    record Contenido(Rareza rango, long monto, Rareza cartaMinima) {}

    private int sinSr;     // cofres seguidos sin un SR o mejor
    private int sinSsr;

    Contenido abrir(GeneradorAleatorio azar) {
        int n = azar.siguienteEntero(100);
        Rango r = n < Rango.SSR.probabilidad ? Rango.SSR : n < Rango.SSR.probabilidad + Rango.SR.probabilidad ? Rango.SR : Rango.R;
        if (sinSsr >= CADA_SSR - 1) r = Rango.SSR;
        else if (sinSr >= CADA_SR - 1 && r == Rango.R) r = Rango.SR;
        sinSr = r == Rango.R ? sinSr + 1 : 0;
        sinSsr = r == Rango.SSR ? 0 : sinSsr + 1;

        int suerte = azar.siguienteEntero(100), i = 0;
        while (suerte >= r.pesos[i]) suerte -= r.pesos[i++];
        boolean carta = r.conCarta == 100 || azar.siguienteEntero(100) < r.conCarta;
        return new Contenido(r.rareza, r.premios[i], carta ? r.cartaMinima : null);
    }

    /** Con la misma forma que la piedad del gacha, para dibujarla igual. */
    Map<String, Object> piedad() {
        Map<String, Object> d = new LinkedHashMap<>();
        d.put("SR", Map.of("cada", CADA_SR, "faltan", CADA_SR - sinSr));
        d.put("SSR", Map.of("cada", CADA_SSR, "faltan", CADA_SSR - sinSsr));
        return d;
    }

    static Map<String, Object> probabilidades() {
        Map<String, Object> d = new LinkedHashMap<>();
        for (Rango r : Rango.values()) d.put(r.name(), r.probabilidad);
        return d;
    }

    Map<String, Object> exportar() {
        Map<String, Object> d = new LinkedHashMap<>();
        d.put("sinSr", sinSr);
        d.put("sinSsr", sinSsr);
        return d;
    }

    void importar(Map<String, Object> d) {
        sinSr = Math.max(0, Math.min(CADA_SR - 1, Datos.entero(d, "sinSr", 0)));
        sinSsr = Math.max(0, Math.min(CADA_SSR - 1, Datos.entero(d, "sinSsr", 0)));
    }
}
