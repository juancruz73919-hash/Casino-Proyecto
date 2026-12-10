"use strict";
/*
  Frontend del casino. Habla con el backend Java por la API:
    GET /api/jugador · GET /api/juegos · POST /api/rondas · POST /api/rondas/{id}/accion
  Para dibujar un juego nuevo: crea una función render(estado, contenedor) y añádela a RENDERIZADORES.
  Si no existe, se muestra el texto del juego (funciona sin tocar nada).
*/

const $ = (id) => document.getElementById(id);
const sesion = { juego: null, rondaId: null };

function el(etiqueta, clase, texto) {          // crea elementos sin usar innerHTML
  const e = document.createElement(etiqueta);
  if (clase) e.className = clase;
  if (texto !== undefined) e.textContent = texto;
  return e;
}

async function api(ruta, metodo = "GET", cuerpo = null) {
  const op = { method: metodo, headers: {} };
  if (cuerpo !== null) {
    op.headers["Content-Type"] = "application/json";
    op.body = JSON.stringify(cuerpo);
  }
  let resp;
  try { resp = await fetch(ruta, op); }
  catch (e) { throw new Error("No se pudo conectar con el servidor. ¿Está corriendo?"); }
  let datos = null;
  try { datos = await resp.json(); } catch (e) { /* sin cuerpo */ }
  if (!resp.ok) throw new Error((datos && datos.error) || "Error " + resp.status);
  return datos;
}

function mostrarError(msg) { $("error").textContent = msg; $("error").hidden = !msg; }
function ponerSaldo(n) { $("saldo").textContent = n.toLocaleString("es"); }
function bloquear(si) { document.querySelectorAll("#mesa button, #mesa input").forEach((b) => (b.disabled = si)); }

async function ejecutar(peticion) {            // envuelve cada llamada: bloquea, muestra errores
  mostrarError("");
  bloquear(true);
  try { dibujarRonda(await peticion()); }
  catch (e) { mostrarError(e.message); }
  finally { bloquear(false); }
}

/* ---------- Dibujo de cada juego ---------- */
const SIMBOLOS = { CORAZONES: "♥", DIAMANTES: "♦", TREBOLES: "♣", PICAS: "♠" };
const VALORES = { DOS: "2", TRES: "3", CUATRO: "4", CINCO: "5", SEIS: "6", SIETE: "7", OCHO: "8", NUEVE: "9", DIEZ: "10", J: "J", Q: "Q", K: "K", AS: "A" };

function carta(c) {
  if (c.oculta) return el("div", "carta oculta", "?");
  const roja = c.palo === "CORAZONES" || c.palo === "DIAMANTES";
  return el("div", "carta" + (roja ? " roja" : ""), VALORES[c.valor] + SIMBOLOS[c.palo]);
}

function fila(titulo, piezas) {
  const b = el("div", "mano");
  b.appendChild(el("h3", null, titulo));
  const f = el("div", "cartas");
  piezas.forEach((p) => f.appendChild(p));
  b.appendChild(f);
  return b;
}

function renderBlackjack(e, cont) {
  const d = e.datos;
  const vc = e.terminada ? " · " + d.valorCrupier : "";
  cont.appendChild(fila("Crupier" + vc, d.crupier.map(carta)));
  cont.appendChild(fila("Tú · " + d.valorJugador, d.jugador.map(carta)));
}

function renderDados(e, cont) {
  const d = e.datos;
  if (!d.jugador) return renderGenerico(e, cont);
  const dado = (n) => el("div", "dado", String(n));
  cont.appendChild(fila("Tú · " + d.totalJugador, d.jugador.map(dado)));
  cont.appendChild(fila("Casa · " + d.totalCasa, d.casa.map(dado)));
}

function renderGenerico(e, cont) { cont.appendChild(el("pre", "texto-estado", e.texto)); }

const RENDERIZADORES = { blackjack: renderBlackjack, dados: renderDados };

/* ---------- Estado de la pantalla ---------- */
function dibujarRonda(r) {
  sesion.rondaId = r.rondaId;
  ponerSaldo(r.saldo);
  const e = r.estado;

  $("tablero").replaceChildren();
  (RENDERIZADORES[sesion.juego.id] || renderGenerico)(e, $("tablero"));

  $("acciones").replaceChildren();
  e.accionesDisponibles.forEach((nombre) => {
    const b = el("button", null, nombre.charAt(0).toUpperCase() + nombre.slice(1));
    b.addEventListener("click", () => ejecutar(() =>
      api("/api/rondas/" + encodeURIComponent(sesion.rondaId) + "/accion", "POST", { accion: nombre, parametros: {} })));
    $("acciones").appendChild(b);
  });

  const res = $("resultado");
  res.hidden = !(e.terminada && e.resultado);
  if (!res.hidden) {
    res.className = "resultado " + e.resultado.tipo.toLowerCase();
    res.textContent = e.resultado.mensaje + " · Pago: " + e.resultado.montoPago + " " + $("moneda").textContent;
  }
  $("apuesta").hidden = !e.terminada;          // la apuesta solo se muestra entre rondas
}

function abrirJuego(juego, jugador) {
  sesion.juego = juego;
  sesion.rondaId = null;
  mostrarError("");
  $("lobby").hidden = true;
  $("mesa").hidden = false;
  $("titulo").textContent = juego.nombre;
  $("tablero").replaceChildren();
  $("acciones").replaceChildren();
  $("resultado").hidden = true;
  $("apuesta").hidden = false;
  $("monto").min = jugador.apuestaMinima;
  $("monto").max = jugador.apuestaMaxima;
  if (!$("monto").value) $("monto").value = jugador.apuestaMinima;
}

async function iniciar() {
  try {
    const jugador = await api("/api/jugador");
    const juegos = await api("/api/juegos");
    $("moneda").textContent = jugador.moneda;
    $("rol").textContent = jugador.ilimitado ? "ADMIN · fichas ilimitadas" : "JUGADOR";
    ponerSaldo(jugador.saldo);

    juegos.forEach((j) => {
      const b = el("button", null, j.nombre);
      b.addEventListener("click", () => abrirJuego(j, jugador));
      $("juegos").appendChild(b);
    });

    $("volver").addEventListener("click", () => { $("mesa").hidden = true; $("lobby").hidden = false; mostrarError(""); });
    $("apuesta").addEventListener("submit", (ev) => {
      ev.preventDefault();
      const monto = Number($("monto").value);
      if (!Number.isInteger(monto)) return mostrarError("La apuesta debe ser un número entero.");
      ejecutar(() => api("/api/rondas", "POST", { juego: sesion.juego.id, monto }));
    });
  } catch (e) {
    mostrarError(e.message);
  }
}

iniciar();
