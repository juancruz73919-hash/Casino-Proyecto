# Cómo agregar un juego nuevo

Cada juego vive en su propio paquete: `com.casino.juegos.<nombre>`.

## Pasos
1. Crear `src/main/java/com/casino/juegos/<nombre>/<Nombre>.java` con `implements Juego`.
2. Definir las acciones del juego como constantes de texto (ej. `public static final String GIRAR = "girar";`).
3. Activarlo con **una línea** en `juegos/JuegosDisponibles.java`:
   `registro.registrar(() -> new MiJuego(generador));`

Nada más. Si necesitas modificar `ApuestaService`, `Billetera` u otro juego, algo está mal.

## Reglas
- Un objeto `Juego` es **una ronda de un jugador**. Se crea uno nuevo por ronda; no guardar datos globales en campos estáticos.
- **Nunca** tocar la billetera. Al terminar, devolver un `ResultadoJuego`; `ApuestaService` paga.
- `montoPago` es el total que vuelve al jugador, apuesta incluida (pierde = 0, empate = lo apostado, gana 1:1 = el doble).
- Todo el azar sale del `GeneradorAleatorio` que recibe el constructor (nunca `new Random()` ni `Math.random()`).
- Dinero siempre en `long` (fichas enteras). Nada de `double`.
- `getEstado()` debe devolver:
  - `datos`: información estructurada para el frontend (listas, números, textos; nada de objetos propios).
  - `texto`: descripción legible para la consola.
  - `accionesDisponibles`: lo que el jugador puede hacer ahora (vacío si terminó).
- Si el juego tiene información oculta (carta tapada, resultado futuro), **no** incluirla en `datos` hasta que corresponda. El frontend puede ver todo lo que se envía.
- Acciones con datos: usar `accion.parametros()` y validar cada parámetro (nunca confiar en lo que llega del navegador).

## Esqueleto
```java
package com.casino.juegos.miJuego;

public class MiJuego implements Juego {
    public static final String JUGAR = "jugar";
    private final GeneradorAleatorio generador;
    private Apuesta apuesta;
    private boolean terminada = true;
    private ResultadoJuego resultado;

    public MiJuego(GeneradorAleatorio generador) { this.generador = generador; }

    @Override public String getId() { return "mi-juego"; }
    @Override public String getNombre() { return "Mi juego"; }

    @Override public void iniciarRonda(Apuesta apuesta) { /* preparar la ronda */ }
    @Override public void ejecutarAccion(Accion accion) { /* aplicar reglas */ }
    @Override public EstadoJuego getEstado() { /* construir el estado */ return null; }
}
```
