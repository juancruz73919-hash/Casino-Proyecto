"use strict";
/*
  Frontend del casino. Habla con el backend Java por la API:
    GET /api/jugador · GET /api/juegos · POST /api/rondas · POST /api/rondas/{id}/accion
  Para dibujar un juego nuevo: crea una función render(estado, contenedor) y añádela a RENDERIZADORES.
  Si necesita una animación, puede devolver una Promise: la pantalla espera a que termine
  antes de mostrar saldo, botones y resultado. Si no existe, se muestra el texto del juego.
*/

const $ = (id) => document.getElementById(id);
const sesion = { juego: null, rondaId: null, vistas: {} };   // vistas = lo ya dibujado (para animar solo lo nuevo)
const reducir = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
let saldoAnterior = null;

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
function bloquear(si) { document.querySelectorAll("#mesa button, #mesa input").forEach((b) => (b.disabled = si)); }

function ponerSaldo(n) {
  const s = $("saldo");
  s.textContent = n.toLocaleString("es");
  if (saldoAnterior !== null && n !== saldoAnterior) {
    s.classList.remove("sube", "baja");
    void s.offsetWidth;                         // reinicia la animación
    s.classList.add(n > saldoAnterior ? "sube" : "baja");
  }
  saldoAnterior = n;
}

async function ejecutar(peticion) {            // envuelve cada llamada: bloquea, muestra errores
  mostrarError("");
  bloquear(true);
  try { await dibujarRonda(await peticion()); }
  catch (e) { mostrarError(e.message); }
  finally { bloquear(false); }
}

/* ---------- Piezas reutilizables ---------- */
// Una fila de piezas (cartas, dados...). Solo las que cambiaron respecto a lo último dibujado llevan animación.
function fila(clave, titulo, piezas) {
  const previas = sesion.vistas[clave] || [];
  const b = el("div", "mano");
  b.appendChild(el("h3", null, titulo));
  const f = el("div", "cartas");
  let orden = 0;
  piezas.forEach((p, i) => {
    if (!reducir && previas[i] !== p.dataset.k) {
      p.classList.add("nueva");
      p.style.animationDelay = (orden++ * 120) + "ms";
    }
    f.appendChild(p);
  });
  sesion.vistas[clave] = piezas.map((p) => p.dataset.k);
  b.appendChild(f);
  return b;
}

/* ---------- Blackjack ---------- */
const SIMBOLOS = { CORAZONES: "♥", DIAMANTES: "♦", TREBOLES: "♣", PICAS: "♠" };
const VALORES = { DOS: "2", TRES: "3", CUATRO: "4", CINCO: "5", SEIS: "6", SIETE: "7", OCHO: "8", NUEVE: "9", DIEZ: "10", J: "J", Q: "Q", K: "K", AS: "A" };

function carta(c) {
  if (c.oculta) {
    const o = el("div", "carta oculta");
    o.dataset.k = "oculta";
    o.setAttribute("role", "img");
    o.setAttribute("aria-label", "Carta oculta");
    return o;
  }
  const roja = c.palo === "CORAZONES" || c.palo === "DIAMANTES";
  const v = VALORES[c.valor], s = SIMBOLOS[c.palo];
  const d = el("div", "carta" + (roja ? " roja" : ""));
  d.dataset.k = c.valor + c.palo;
  d.setAttribute("role", "img");
  d.setAttribute("aria-label", v + " de " + c.palo.toLowerCase());
  [false, true].forEach((inv) => {              // esquina arriba-izquierda y abajo-derecha (girada)
    const esq = el("span", "esq" + (inv ? " inv" : ""));
    esq.appendChild(el("span", null, v));
    esq.appendChild(el("span", null, s));
    d.appendChild(esq);
  });
  d.appendChild(el("span", "centro", s));
  return d;
}

function renderBlackjack(e, cont) {
  const d = e.datos;
  const vc = e.terminada ? " · " + d.valorCrupier : "";
  cont.appendChild(fila("crupier", "Crupier" + vc, d.crupier.map(carta)));
  cont.appendChild(fila("jugador", "Tú · " + d.valorJugador, d.jugador.map(carta)));
}

/* ---------- Dados ---------- */
const PUNTOS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };

function dado(n) {
  const d = el("div", "dado");
  d.dataset.k = String(n);
  d.setAttribute("role", "img");
  d.setAttribute("aria-label", "Dado: " + n);
  for (let i = 0; i < 9; i++) d.appendChild(el("i", PUNTOS[n].includes(i) ? null : "off"));
  return d;
}

function renderDados(e, cont) {
  const d = e.datos;
  if (!d.jugador) return renderGenerico(e, cont);
  cont.appendChild(fila("jugador", "Tú · " + d.totalJugador, d.jugador.map(dado)));
  cont.appendChild(fila("casa", "Casa · " + d.totalCasa, d.casa.map(dado)));
}

/* ---------- Tragamonedas ---------- */
const SIMBOLOS_SLOT = { CEREZA: "🍒", LIMON: "🍋", CAMPANA: "🔔", ESTRELLA: "⭐", SIETE: "7" };
const CLAVES_SLOT = Object.keys(SIMBOLOS_SLOT);

function ponerSimbolo(nodo, clave) {
  nodo.textContent = SIMBOLOS_SLOT[clave];
  nodo.dataset.s = clave;
}

function tablaPagos(pagos) {                    // la tabla viene del backend: así no se repiten los números
  const ul = el("ul", "pagos");
  (pagos || []).forEach((p) =>
    ul.appendChild(el("li", null, p.simbolos.map((s) => SIMBOLOS_SLOT[s]).join(" ") + "  paga ×" + p.paga)));
  return ul;
}

function renderTragamonedas(e, cont) {
  const d = e.datos;
  const maquina = el("div", "maquina");
  const carretes = el("div", "carretes");
  const nodos = [0, 1, 2].map(() => {
    const n = el("div", "carrete vacio", "?");
    carretes.appendChild(n);
    return n;
  });
  maquina.appendChild(carretes);
  cont.appendChild(maquina);
  cont.appendChild(tablaPagos(d.pagos));
  if (!d.carretes) return null;                 // aún no se ha girado

  const final = d.carretes;
  const clave = final.join();
  const repetido = sesion.vistas.carretes === clave;
  sesion.vistas.carretes = clave;
  nodos.forEach((n) => n.classList.remove("vacio"));
  const cerrar = () => { if (e.resultado && e.resultado.tipo === "GANA") maquina.classList.add("gana"); };

  if (repetido || reducir) {
    nodos.forEach((n, i) => ponerSimbolo(n, final[i]));
    cerrar();
    return null;
  }
  // El resultado real ya lo decidió el servidor: esto es solo la animación (Math.random es solo visual).
  return new Promise((resolver) => {
    nodos.forEach((n, i) => {
      n.classList.add("girando");
      const giro = setInterval(() => ponerSimbolo(n, CLAVES_SLOT[Math.floor(Math.random() * CLAVES_SLOT.length)]), 70);
      setTimeout(() => {
        clearInterval(giro);
        n.classList.remove("girando");
        ponerSimbolo(n, final[i]);
        n.classList.add("para");
        if (i === nodos.length - 1) { cerrar(); resolver(); }
      }, 900 + i * 450);
    });
  });
}

/* ---------- Genérico y registro de juegos ---------- */
function renderGenerico(e, cont) { cont.appendChild(el("pre", "texto-estado", e.texto)); }

const RENDERIZADORES = { blackjack: renderBlackjack, dados: renderDados, tragamonedas: renderTragamonedas };
const ICONOS = { blackjack: "♠", dados: "⚄", tragamonedas: "7" };
const DESCRIPCIONES = {
  blackjack: "Acércate a 21 sin pasarte y supera al crupier.",
  dados: "Dos dados contra la casa: gana el total más alto.",
  tragamonedas: "Tres carretes y premios por cada combinación.",
};

/* ---------- Pantallas: portada → lobby → mesa ---------- */
function irA(pantalla) {
  $("portada").hidden = pantalla !== "portada";
  $("barra").hidden = pantalla === "portada";
  $("principal").hidden = pantalla === "portada";
  $("lobby").hidden = pantalla !== "lobby";
  $("mesa").hidden = pantalla !== "mesa";
  mostrarError("");
  window.scrollTo(0, 0);
}

/* ---------- Estado de la pantalla ---------- */
async function dibujarRonda(r) {
  if (r.rondaId !== sesion.rondaId) sesion.vistas = {};   // ronda nueva: todo se anima
  sesion.rondaId = r.rondaId;
  const e = r.estado;

  $("tablero").replaceChildren();
  $("acciones").replaceChildren();
  $("resultado").hidden = true;

  const espera = (RENDERIZADORES[sesion.juego.id] || renderGenerico)(e, $("tablero"));
  if (espera) await espera;                    // si el juego anima, esperamos antes de mostrar el resultado

  ponerSaldo(r.saldo);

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

function crearFichas(jugador) {
  const cont = $("fichas");
  cont.replaceChildren();
  const min = jugador.apuestaMinima, max = jugador.apuestaMaxima;
  [10, 50, 100, 500, max]
    .filter((v, i, a) => v >= min && v <= max && a.indexOf(v) === i)
    .forEach((v) => {
      const b = el("button", "ficha", String(v));
      b.type = "button";
      b.setAttribute("aria-label", "Apostar " + v);
      b.addEventListener("click", () => { $("monto").value = v; });
      cont.appendChild(b);
    });
}

function abrirJuego(juego, jugador) {
  sesion.juego = juego;
  sesion.rondaId = null;
  sesion.vistas = {};
  irA("mesa");
  $("titulo").textContent = juego.nombre;
  $("tablero").replaceChildren();
  $("acciones").replaceChildren();
  $("resultado").hidden = true;
  $("apuesta").hidden = false;
  $("monto").min = jugador.apuestaMinima;
  $("monto").max = jugador.apuestaMaxima;
  if (!$("monto").value) $("monto").value = jugador.apuestaMinima;
  crearFichas(jugador);
}

async function iniciar() {
  try {
    const jugador = await api("/api/jugador");
    const juegos = await api("/api/juegos");
    $("moneda").textContent = jugador.moneda;
    $("rol").textContent = jugador.ilimitado ? "ADMIN · fichas ilimitadas" : "JUGADOR";
    ponerSaldo(jugador.saldo);

    juegos.forEach((j) => {
      const b = el("button", "tarjeta");
      b.type = "button";
      const medalla = el("span", "medalla");
      medalla.appendChild(el("span", "icono", ICONOS[j.id] || "♦"));
      b.appendChild(medalla);
      b.appendChild(el("span", "nombre", j.nombre));
      b.appendChild(el("span", "descripcion", DESCRIPCIONES[j.id] || "Prueba tu suerte en esta mesa."));
      b.appendChild(el("span", "jugar", "Jugar"));
      b.addEventListener("click", () => abrirJuego(j, jugador));
      $("juegos").appendChild(b);
    });

    $("entrar").disabled = false;               // la portada solo deja entrar cuando el servidor respondió
    $("entrar").addEventListener("click", () => irA("lobby"));
    $("inicio").addEventListener("click", () => irA("portada"));
    $("volver").addEventListener("click", () => irA("lobby"));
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