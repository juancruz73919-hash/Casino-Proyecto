public class ApuestaService {

    public void iniciarRonda(Juego juego, Apuesta apuesta) {
        Billetera billetera = apuesta.getJugador().getBilletera();
        if (!billetera.puedePagar(apuesta.getMonto())) {
            throw new IllegalStateException("Saldo insuficiente");
        }
        billetera.retirar(apuesta.getMonto());
        juego.iniciarRonda(apuesta);
        if (juego.rondaTerminada()) {
            pagar(juego, apuesta);
        }
    }

    public void ejecutarAccion(Juego juego, Apuesta apuesta, Accion accion) {
        juego.ejecutarAccion(accion);
        if (juego.rondaTerminada()) {
            pagar(juego, apuesta);
        }
    }

    private void pagar(Juego juego, Apuesta apuesta) {
        double pago = juego.getResultado().getMontoPago();
        if (pago > 0) {
            apuesta.getJugador().getBilletera().depositar(pago);
        }
    }
}