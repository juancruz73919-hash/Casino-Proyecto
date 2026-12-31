package com.casino.modelo;

/** Saldo de un jugador en fichas enteras. Segura para uso concurrente. */
public class Billetera {
    private long saldo;
    private final boolean ilimitada; // true en modo admin

    public Billetera(long saldoInicial, boolean ilimitada) {
        this.saldo = saldoInicial;
        this.ilimitada = ilimitada;
    }

    public synchronized long getSaldo() {
        return saldo;
    }

    /** Solo para cargar una partida guardada. */
    public synchronized void fijarSaldo(long saldo) {
        if (saldo < 0) throw new IllegalArgumentException("Saldo negativo");
        this.saldo = saldo;
    }

    public boolean isIlimitada() {
        return ilimitada;
    }

    public synchronized boolean puedePagar(long monto) {
        return ilimitada || saldo >= monto;
    }

    public synchronized void depositar(long monto) {
        if (monto < 0) throw new IllegalArgumentException("Monto negativo");
        saldo += monto;
    }

    public synchronized void retirar(long monto) {
        if (monto < 0) throw new IllegalArgumentException("Monto negativo");
        if (!puedePagar(monto)) throw new IllegalStateException("Saldo insuficiente");
        if (!ilimitada) saldo -= monto;
    }
}
