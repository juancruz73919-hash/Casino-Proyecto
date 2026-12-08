public class ResultadoJuego {
    public enum Tipo { GANA , PIERDE , EMPATE }
    
    
    private final Tipo tipo;
    private final double montoPago;
    private final String mensaje;
    

    public ResultadoJuego(Tipo tipo, double montoPago , String mensaje) {
        this.tipo = tipo;
        this.montoPago = montoPago;
        this.mensaje = mensaje;
    }

    public Tipo geTipo() {return tipo;}
    public double getMontoPago() {return montoPago;}
    public String getMensaje() {return mensaje;}
}