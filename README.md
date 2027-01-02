# Casino Virtual

Un casino de una calle japonesa que se juega en el navegador. Todo se apuesta con chelines virtuales: **no se usa dinero real en ningún momento**.

![La calle del casino, con un puesto por cada mesa](docs/calle.jpg)

El servidor está hecho en Java y decide todos los resultados y premios. La página solo los dibuja, con HTML, CSS y JavaScript. No usa ninguna librería ni framework.

## Cómo abrirlo

### Solo para jugar (Windows)

Consigue `Casino-Windows.zip`, extrae toda la carpeta y abre `Casino.exe`. No hay que instalar nada: Java va incluido. El juego ocupa toda la pantalla (`F11` entra y sale de ese modo), se guarda solo y se cierra con el botón rojo de apagado.

### Para modificar el código

Necesitas un **JDK 17 o más nuevo** ([descárgalo aquí](https://adoptium.net)).

**En Windows:** haz doble clic en `Iniciar casino.bat`. Compila el proyecto, arranca el servidor y abre el navegador.

**En Mac o Linux,** desde la carpeta del proyecto:

```bash
javac -encoding UTF-8 --release 17 -d target/casino -sourcepath src/main/java src/main/java/com/casino/web/Servidor.java
java -cp target/casino com.casino.web.Servidor frontend
```

El casino queda en <http://127.0.0.1:8080>. Para cerrarlo, cierra la ventana o pulsa `Ctrl + C`.

Si después de actualizar sigues viendo la versión anterior, recarga la página con `Ctrl + F5`.

## Las mesas

Lo que vuelve es la media de cada 100 chelines apostados, sin contar bonos. El botón **?** de cada mesa explica sus reglas, pagos y probabilidades.

| Mesa | En qué consiste | Vuelven |
|---|---|---|
| Blackjack | Acércate a 21 sin pasarte | 97 |
| Dados contra la casa | Gana la suma más alta | 100 |
| Tragamonedas | Tres figuras iguales | 94 |
| Ruleta de premios | Veinte casillas, casi ninguna te deja sin nada | 95 |
| Carrera de caballos | Acierta el color del ganador | 95 |
| Ruleta europea | Números, colores, docenas y columnas | 97 |
| Cohete | Retírate antes de que explote | 96 |
| Raspa y gana | Tres cartones, de 500 a 1.500 chelines | 90 a 96 |
| Torre del dragón | Sube pisos sin despertar al dragón | 96 |
| Pesca de koi | Lanza el anzuelo y llena tu acuario | 95 |

![Una mano de blackjack contra el zorro](docs/blackjack.jpg)

## Además de apostar

- **Progreso:** niveles, rachas, modo fiebre, misiones diarias, logros, maestría de cada mesa y un árbol de mejoras.
- **Gacha:** 77 cartas inspiradas en la baraja hanafuda. Lleva tres en la mano y cada una te da un bono.
- **Cofres** de rango R, SR y SSR, con garantía contra la mala suerte.
- **Jefes:** el reto del zorro y una carrera de cinco peleas con dados.
- **Tres ranuras de guardado,** que se guardan solas en la carpeta `partidas/`.

![Las cartas que llevas en la mano y tu álbum](docs/cartas.jpg)

## Cómo está organizado

```
src/main/java/com/casino/
  web/           servidor y rutas de la API (empieza en Servidor.java)
  juegos/        las diez mesas; cada una es una clase que implementa Juego
  servicios/     ApuestaService: el único lugar que cobra y paga apuestas
  recompensas/   niveles, racha, fiebre, cofres y reto del zorro
  gacha/         cartas, probabilidades y bonos
  jefes/         carrera de jefes
  guardado/      las tres ranuras
src/test/java/   pruebas automáticas
windows/         lo que hace falta para crear Casino.exe
frontend/        la página (empieza en index.html y app.js)
```

### Añadir un juego

1. Crea su clase en `juegos/` implementando `Juego`.
2. Regístrala en `JuegosDisponibles.java`.
3. Dibuja su mesa en `frontend/` y escribe sus reglas en `REGLAS`, dentro de `ayuda.js`.

## Pruebas

Con [Maven](https://maven.apache.org/install.html) instalado:

```bash
mvn test
```

Comprueban, entre otras cosas, que cada juego devuelve lo que dice su ayuda, que la piedad del gacha y de los cofres se cumple y que las partidas no se mezclan ni se pierden. Maven descarga JUnit la primera vez y solo lo usa para las pruebas.

## Crear Casino.exe

Con Python 3.9 o más nuevo y el JDK, desde cualquier sistema:

```bash
python windows/empaquetar.py
```

Deja `Casino-Windows.zip` en `target/windows/`. La primera vez descarga el compilador y el Java para Windows. El zip no se sube al repositorio, porque pesa unos 31 MB.

## Colaborar

1. Crea una rama: `git checkout -b mi-cambio`
2. Haz tus cambios y ejecuta `mvn test`.
3. Sube la rama y abre un pull request hacia `principal`.
