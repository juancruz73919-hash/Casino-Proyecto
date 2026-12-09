package com.casino.consola;

import com.casino.aleatorio.GeneradorReal;
import com.casino.config.ConfiguracionCasino;
import com.casino.juegos.Accion;
import com.casino.juegos.JuegosDisponibles;
import com.casino.juegos.RegistroJuegos;
import com.casino.juegos.RegistroJuegos.InfoJuego;
import com.casino.modelo.Jugador;
import com.casino.modelo.ResultadoJuego;
import com.casino.modelo.Rol;
import com.casino.servicios.ApuestaService;
import com.casino.servicios.EstadoRonda;

import java.util.List;
import java.util.Scanner;

/** Interfaz de consola temporal para probar los juegos. La web la reemplazará. */
public class Main {
    public static void main(String[] args) {
        Scanner entrada = new Scanner(System.in);
        Jugador jugador = new Jugador(1, "Admin", Rol.ADMIN); // cambiar a Rol.JUGADOR para probar saldo real
        RegistroJuegos registro = JuegosDisponibles.crear(new GeneradorReal());
        ApuestaService servicio = new ApuestaService(registro);

        while (true) {
            List<InfoJuego> juegos = registro.catalogo();
            System.out.println("\n=== CASINO ===");
            for (int i = 0; i < juegos.size(); i++) {
                System.out.println((i + 1) + ") " + juegos.get(i).nombre());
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

    private static void jugar(Scanner entrada, Jugador jugador, InfoJuego juego, ApuestaService servicio) {
        String moneda = ConfiguracionCasino.NOMBRE_MONEDA;
        System.out.println("\n=== " + juego.nombre() + " ===");

        boolean seguir = true;
        while (seguir) {
            System.out.println("\nSaldo: " + jugador.getBilletera().getSaldo() + " " + moneda);
            System.out.print("¿Cuánto apuestas? ");

            EstadoRonda ronda;
            try {
                long monto = Long.parseLong(entrada.nextLine().trim());
                ronda = servicio.iniciarRonda(jugador, juego.id(), monto);
            } catch (NumberFormatException e) {
                System.out.println("Escribe un número entero.");
                continue;
            } catch (IllegalArgumentException | IllegalStateException e) {
                System.out.println("No se pudo iniciar: " + e.getMessage());
                continue;
            }

            while (!ronda.estado().terminada()) {
                System.out.println("\n" + ronda.estado().texto());
                List<String> acciones = ronda.estado().accionesDisponibles();
                for (int i = 0; i < acciones.size(); i++) {
                    System.out.println((i + 1) + ") " + acciones.get(i));
                }
                System.out.print("Elige una acción: ");
                try {
                    int op = Integer.parseInt(entrada.nextLine().trim());
                    ronda = servicio.ejecutarAccion(jugador, ronda.rondaId(), Accion.de(acciones.get(op - 1)));
                } catch (NumberFormatException | IndexOutOfBoundsException e) {
                    System.out.println("Opción no válida.");
                }
            }

            System.out.println("\n" + ronda.estado().texto());
            ResultadoJuego r = ronda.estado().resultado();
            System.out.println(r.mensaje() + " Pago: " + r.montoPago() + " " + moneda);

            System.out.print("\n¿Otra ronda? [s/n]: ");
            seguir = entrada.nextLine().trim().equalsIgnoreCase("s");
        }
    }
}
