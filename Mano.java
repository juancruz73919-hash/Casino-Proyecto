import java.util.ArrayList;
import java.util.List;

public class Mano {
    private final List<Carta> cartas = new ArrayList<>();

    public void agregar(Carta carta) {
        cartas.add(carta);
    }

    public List<Carta> getCartas() {
        return List.copyOf(cartas);
    }

    public int calcularValor() {
        int total = 0;
        int ases = 0;
        for (Carta c : cartas) {
            total += c.getPuntos();
            if (c.getValor() == Valor.AS) ases++;
        }
        // Cada As pasa de 11 a 1 si hace falta para no pasarse de 21
        while (total > 21 && ases > 0) {
            total -= 10;
            ases--;
        }
        return total;
    }

    public boolean esBlackjack() {
        return cartas.size() == 2 && calcularValor() == 21;
    }

    public boolean sePaso() {
        return calcularValor() > 21;
    }

    public void limpiar() {
        cartas.clear();
    }

    @Override
    public String toString() {
        return cartas + " (" + calcularValor() + ")";
    }
}