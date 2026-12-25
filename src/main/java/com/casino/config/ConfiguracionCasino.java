package com.casino.config;

/** Valores globales del casino. Todo el dinero se maneja en enteros (chelines). */
public final class ConfiguracionCasino {
    private ConfiguracionCasino() {}

    public static final String NOMBRE_MONEDA = "Chelines"; // cambiar aquí el nombre definitivo
    public static final long APUESTA_MINIMA = 10;
    public static final long APUESTA_MAXIMA = 10_000;
    public static final long SALDO_INICIAL = 1000;
}
