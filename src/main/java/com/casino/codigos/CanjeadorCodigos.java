package com.casino.codigos;

import com.casino.guardado.Datos;
import com.casino.guardado.Guardable;

import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.LongConsumer;

/**
 * Códigos promocionales que regalan chelines. No sabe nada de HTTP ni de la billetera: recibe un
 * "abonador" (qué hacer para sumar dinero al jugador) y se limita a validar y registrar los canjes.
 *
 * Los códigos no distinguen mayúsculas de minúsculas ("gold" = "GOLD") y se ignoran los espacios.
 */
public class CanjeadorCodigos implements Guardable {

    /** Códigos y lo que regalan, en chelines. Para añadir uno nuevo basta una línea. */
    private static final Map<String, Long> CODIGOS = Map.of(
            "GOLD", 10_000L,
            "PLACA", 1_000L);

    /** true: cada jugador puede canjear cada código una sola vez. false: se pueden repetir. */
    private static final boolean UNA_VEZ_POR_JUGADOR = true;

    private static final int LARGO_MAXIMO = 40;

    public record Resultado(boolean valido, long monto, String mensaje) {}

    private final LongConsumer abonador;                         // suma dinero al jugador
    private final Set<String> canjeados = ConcurrentHashMap.newKeySet(); // "jugador:CODIGO"

    public CanjeadorCodigos(LongConsumer abonador) {
        this.abonador = abonador;
    }

    @Override
    public String clave() { return "codigos"; }

    @Override
    public synchronized Map<String, Object> exportar() {
        return Map.of("canjeados", List.copyOf(canjeados));
    }

    @Override
    public synchronized void importar(Map<String, Object> datos) {
        canjeados.clear();
        canjeados.addAll(Datos.textos(datos, "canjeados"));
    }

    public synchronized Resultado canjear(String jugadorId, String codigoEscrito) {
        String codigo = normalizar(codigoEscrito);
        if (codigo.isEmpty()) {
            return new Resultado(false, 0, "Escribe un código.");
        }
        Long monto = CODIGOS.get(codigo);
        if (monto == null) {
            return new Resultado(false, 0, "Ese código no es válido.");
        }
        String clave = jugadorId + ":" + codigo;
        if (UNA_VEZ_POR_JUGADOR && canjeados.contains(clave)) {
            return new Resultado(false, 0, "Ya canjeaste el código " + codigo + ".");
        }
        abonador.accept(monto);   // si el abono fallara, la excepción sale y el código NO se marca como usado
        canjeados.add(clave);
        return new Resultado(true, monto, "Código " + codigo + " canjeado.");
    }

    private static String normalizar(String texto) {
        if (texto == null) return "";
        String limpio = texto.trim().toUpperCase(Locale.ROOT);
        return limpio.length() > LARGO_MAXIMO ? "" : limpio;
    }
}
