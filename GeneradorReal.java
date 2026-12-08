import java.util.Random;


public class GeneradorReal implements GeneradorAleatorio {
    private final Random  random = new Random();

    @Override 
    public int siguienteEntero(int limite) {
        return random.nextInt(limite);
    }
}
