package com.casino.modelo;

import com.casino.config.ConfiguracionCasino;

public class Jugador {
    private final int id;
    private final String nombre;
    private final Rol rol;
    private final Billetera billetera;

    public Jugador(int id, String nombre, Rol rol) {
        this.id = id;
        this.nombre = nombre;
        this.rol = rol;
        this.billetera = new Billetera(ConfiguracionCasino.SALDO_INICIAL, rol == Rol.ADMIN);
    }

    public int getId() { return id; }
    public String getNombre() { return nombre; }
    public Rol getRol() { return rol; }
    public Billetera getBilletera() { return billetera; }
}
