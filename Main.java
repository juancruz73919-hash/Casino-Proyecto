import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner entrada = new Scanner(System.in);
        Jugador jugador = new Jugador(1, "Admin", Rol.ADMIN);
        Juego juego = new Blackjack(new GeneradorReal());
        ApuestaService servicio = new ApuestaService();
        String moneda = ConfiguracionesCasino.NOMBRE_MONEDA;

        System.out.println("=== " + juego.getNombre() + " ===");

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
                System.out.print("[p] pedir carta, [s] plantarse: ");
                String opcion = entrada.nextLine().trim().toLowerCase();
                if (opcion.equals("p")) {
                    servicio.ejecutarAccion(juego, apuesta, Accion.PEDIR);
                } else if (opcion.equals("s")) {
                    servicio.ejecutarAccion(juego, apuesta, Accion.PLANTARSE);
                } else {
                    System.out.println("Opción no válida.");
                }
            }

            System.out.println("\n" + juego.getEstado());
            ResultadoJuego r = juego.getResultado();
            System.out.println(r.getMensaje() + " Pago: " + r.getMontoPago() + " " + moneda);

            System.out.print("\n¿Otra ronda? [s/n]: ");
            seguir = entrada.nextLine().trim().equalsIgnoreCase("s");
        }
        System.out.println("¡Hasta luego!");
    }
}