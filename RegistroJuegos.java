import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

public class RegistroJuegos {
    private final Map<String, Juego> juegos = new LinkedHashMap<>();

    public void registrar(Juego juego) {
        juegos.put(juego.getId(), juego);
    }

    public List<Juego> listar() {
        return new ArrayList<>(juegos.values());
    }
}