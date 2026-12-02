public class Billetera {
    private double saldo;
    private final boolean ilimitada;

    public Billetera(double saldoInicial , boolean ilimitada)  {
        this.saldo = saldoInicial;
        this.ilimitada = ilimitada;
    }
    public double getSaldo() {
        return saldo;
    }
    public boolean puedePagar(double monto) {
        return ilimitada || saldo >= monto;
    }
    public void depositar(double monto) {
        if ( 0 > monto) throw new IllegalArgumentException("monto negativo");
        saldo += monto;
    }
    public void retirar(double monto) {
        if (0 > monto) throw new IllegalArgumentException("dinero negstivo");
        if (!puedePagar(monto)) throw new IllegalArgumentException("saldo insuficiente");
        if (!ilimitada) saldo -= monto;
    }
}
