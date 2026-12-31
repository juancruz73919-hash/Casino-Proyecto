package com.casino.guardado;

import java.util.Map;

/** Una parte del casino cuyo progreso se guarda en la partida. */
public interface Guardable {
    /** Nombre de su sección dentro del archivo. */
    String clave();

    Map<String, Object> exportar();

    /** Sustituye TODO su estado. Un mapa vacío significa partida nueva. */
    void importar(Map<String, Object> datos);
}
