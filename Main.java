import java.util.List;
import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner entrada = new Scanner(System.in);
        Jugador jugador = new Jugador(1, "Admin", Rol.ADMIN);
        ApuestaService servicio = new ApuestaService();

        GeneradorAleatorio generador = new GeneradorReal();
        RegistroJuegos registro = new RegistroJuegos();
        registro.registrar(new Blackjack(generador));
        registro.registrar(new Dados(generador));

        while (true) {
            List<Juego> juegos = registro.listar();
            System.out.println("\n=== CASINO ===");
            for (int i = 0; i < juegos.size(); i++) {
                System.out.println((i + 1) + ") " + juegos.get(i).getNombre());
            }
            System.out.println("0) Salir");
            System.out.print("Elige un juego: ");

            int opcion;
            try {
                opcion = Integer.parseInt(entrada.nextLine().trim());
            } catch (NumberFormatException e) {
                System.out.println("Opción no válida.");
                continue;
            }
            if (opcion == 0) break;
            if (opcion < 1 || opcion > juegos.size()) {
                System.out.println("Opción no válida.");
                continue;
            }
            jugar(entrada, jugador, juegos.get(opcion - 1), servicio);
        }
        System.out.println("¡Hasta luego!");
    }

    private static void jugar(Scanner entrada, Jugador jugador, Juego juego, ApuestaService servicio) {
        String moneda = ConfiguracionesCasino.NOMBRE_MONEDA;
        System.out.println("\n=== " + juego.getNombre() + " ===");

        boolean seguir = true;
        while (seguir) {
            System.out.println("\nSaldo: " + jugador.getBilletera().getSaldo() + " " + moneda);
            System.out.print("¿Cuánto apuestas? ");

            Apuesta apuesta;
            try {
                double monto = Double.parseDouble(entrada.nextLine().trim().replace(',', '.'));
                apuesta = new Apuesta(jugador, monto);
                servicio.iniciarRonda(juego, apuesta);
            } catch (IllegalArgumentException | IllegalStateException e) {
                System.out.println("No se pudo iniciar: " + e.getMessage());
                continue;
            }

            while (!juego.rondaTerminada()) {
                System.out.println("\n" + juego.getEstado());
                List<Accion> acciones = juego.getAccionesDisponibles();
                for (int i = 0; i < acciones.size(); i++) {
                    System.out.println((i + 1) + ") " + acciones.get(i));
                }
                System.out.print("Elige una acción: ");
                try {
                    int op = Integer.parseInt(entrada.nextLine().trim());
                    servicio.ejecutarAccion(juego, apuesta, acciones.get(op - 1));
                } catch (NumberFormatException | IndexOutOfBoundsException e) {
                    System.out.println("Opción no válida.");
                }
            }

            System.out.println("\n" + juego.getEstado());
            ResultadoJuego r = juego.getResultado();
            System.out.println(r.getMensaje() + " Pago: " + r.getMontoPago() + " " + moneda);

            System.out.print("\n¿Otra ronda? [s/n]: ");
            seguir = entrada.nextLine().trim().equalsIgnoreCase("s");
        }
    }
}