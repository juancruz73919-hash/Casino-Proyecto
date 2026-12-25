"use strict";
/*
  Frontend del casino. Habla con el backend Java por la API:
    GET /api/jugador · GET /api/juegos · POST /api/rondas · POST /api/rondas/{id}/accion
  Para dibujar un juego nuevo: crea una función render(estado, contenedor) y añádela a RENDERIZADORES.
  Si necesita una animación, puede devolver una Promise: la pantalla espera a que termine
  antes de mostrar saldo, botones y resultado. Si no existe, se muestra el texto del juego.
*/

const $ = (id) => document.getElementById(id);

// Moneda del casino. Para cambiarle el nombre, edita estas dos líneas.
const MONEDA = "chelines";
const MONEDA_SINGULAR = "chelín";
function unidad(n) { return n === 1 ? MONEDA_SINGULAR : MONEDA; }

// El sonido es un extra: si no hay audio (o sonido.js no cargó), el juego sigue igual.
function sonar(nombre, opciones) {
  try { if (typeof Sonido !== "undefined") Sonido.tocar(nombre, opciones); } catch (e) { /* sin audio */ }
}
function motor(accion, multiplicador) {         // el ruido continuo del cohete
  try { if (typeof Sonido !== "undefined") Sonido.motor[accion](multiplicador); } catch (e) { /* sin audio */ }
}
const sesion = { juego: null, jugador: null, rondaId: null, vistas: {}, alSalir: [],
                 apuesta: 0, fichas: {}, pilaPrevia: {}, temporizadorPila: null };   // vistas = lo ya dibujado (para animar solo lo nuevo)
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
  $("moneda").textContent = unidad(n);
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

/* ---------- Manos, fichas y pila de apuesta ---------- */
const DENOMINACIONES = [5000, 1000, 500, 100, 50, 10, 5, 1];    // para repartir un monto en fichas
const SELECTOR_FICHAS = [10, 50, 100, 500, 1000, 5000];           // fichas que puedes tocar para apostar
const PASO_FICHA = 10;                                       // píxeles que sobresale cada ficha dentro de una pila
const MAX_VISIBLES = 8;                                    // más fichas que esto se resumen con «×N»

function crearFicha(valor, clase, etiqueta) {
  const f = el(etiqueta || "div", "ficha-v" + (clase ? " " + clase : ""));
  f.dataset.valor = String(valor);
  f.appendChild(el("span", null, String(valor)));
  return f;
}

function descomponer(monto) {                   // 1500 -> [{valor: 1000, cantidad: 1}, {valor: 500, cantidad: 1}]
  const lista = [];
  let resto = Math.max(0, Math.floor(monto));
  DENOMINACIONES.forEach((valor) => {
    const cantidad = Math.floor(resto / valor);
    if (cantidad > 0) { lista.push({ valor, cantidad }); resto -= cantidad * valor; }
  });
  return lista;
}

// Fichas con las que se dibuja un monto: las que tú colocaste (3 × 500), o un reparto automático si no coincide
function fichasDe(monto) {
  const m = sesion.fichas;
  const suma = Object.keys(m).reduce((t, v) => t + Number(v) * m[v], 0);
  if (monto > 0 && suma === monto) {
    return Object.keys(m).map(Number).filter((v) => m[v] > 0).sort((a, b) => b - a)
      .map((valor) => ({ valor, cantidad: m[valor] }));
  }
  return descomponer(monto);
}

function sumaFichas() {
  return Object.keys(sesion.fichas).reduce((t, v) => t + Number(v) * sesion.fichas[v], 0);
}

function fichasDeMonto(monto) {                 // {500: 3, 10: 1}
  const m = {};
  descomponer(monto).forEach(({ valor, cantidad }) => { m[valor] = cantidad; });
  return m;
}

function valorApuesta() { return Math.max(0, Math.floor(Number($("monto").value) || 0)); }

// Dibuja las fichas sobre la mesa. animar: true = cae solo la ficha nueva; "todo" = caen las de cada montón.
function mostrarPila(monto, etiqueta, clase, animar) {
  const pila = $("pila");
  if (!pila) return;
  const base = animar === "todo" ? {} : sesion.pilaPrevia;
  const nuevas = {};
  pila.className = "pila" + (clase ? " " + clase : "");
  const fichas = el("div", "pila-fichas");
  fichasDe(monto).forEach(({ valor, cantidad }) => {
    const visibles = Math.min(cantidad, MAX_VISIBLES);
    const col = el("div", "pila-col");
    col.style.height = (54 + (visibles - 1) * PASO_FICHA) + "px";
    for (let i = 0; i < visibles; i++) {
      const f = crearFicha(valor);
      f.style.bottom = (i * PASO_FICHA) + "px";
      if (animar && !reducir && i === visibles - 1 && cantidad > (base[valor] || 0)) f.classList.add("cae");
      col.appendChild(f);
    }
    if (cantidad > 1) col.appendChild(el("span", "pila-cantidad", "×" + cantidad));
    col.title = "Quitar una ficha de " + valor;
    col.addEventListener("click", () => quitarFicha(valor));
    nuevas[valor] = cantidad;
    fichas.appendChild(col);
  });
  sesion.pilaPrevia = nuevas;
  const placa = el("div", "pila-placa");
  placa.appendChild(el("span", "pila-etiqueta", etiqueta || "Tu apuesta"));
  placa.appendChild(el("strong", null, monto > 0 ? monto.toLocaleString("es") + " " + unidad(monto) : "—"));
  pila.replaceChildren(fichas, placa);
}

function refrescarApuesta(animar) {              // el monto sale de las fichas que hay sobre la mesa
  const monto = sumaFichas();
  $("monto").value = monto > 0 ? String(monto) : "";
  mostrarPila(monto, "Tu apuesta", "", animar);
}

function agregarFicha(valor) {
  clearTimeout(sesion.temporizadorPila);
  const max = sesion.jugador ? sesion.jugador.apuestaMaxima : Infinity;
  if (valorApuesta() + valor > max) return mostrarError("La apuesta máxima es " + max.toLocaleString("es") + ".");
  mostrarError("");
  gesto("apostar");
  sonar("ficha");
  if (sumaFichas() !== valorApuesta()) sesion.fichas = fichasDeMonto(valorApuesta());   // por si escribiste el monto a mano
  sesion.fichas[valor] = (sesion.fichas[valor] || 0) + 1;
  refrescarApuesta(true);
}

function quitarFicha(valor) {                   // tocar un montón de la mesa quita una ficha (solo entre rondas)
  if ($("apuesta").hidden) return;
  clearTimeout(sesion.temporizadorPila);
  if (!sesion.fichas[valor]) return;
  sesion.fichas[valor]--;
  sonar("ficha", { suave: true });
  refrescarApuesta();
}

// Lo que pasa con las fichas al terminar la ronda: premio, devolución o la casa se las lleva
function efectoFinalPila(res) {
  if (sesion.vistas.finalPila === sesion.rondaId) return;   // si se dibuja dos veces la misma ronda, solo suena una
  sesion.vistas.finalPila = sesion.rondaId;
  clearTimeout(sesion.temporizadorPila);
  const pago = res.montoPago, apostado = sesion.apuesta || 0;
  const razon = apostado > 0 ? pago / apostado : 1;
  if (pago > apostado) {                        // el crupier te paga: las fichas llegan volando
    mostrarPila(pago, "Premio", "gana", "todo");
    if (!reducir && $("pila")) $("pila").classList.add("llegando");
    gestoCrupier("pagar");
    sonar("ganar", { intensidad: razon >= 25 ? 3 : razon >= 5 ? 2 : 1 });
    volarFichas(pago, () => { if ($("pila")) $("pila").classList.remove("llegando"); });
  } else if (pago === apostado && pago > 0) {
    mostrarPila(pago, "Devuelto", "empate", "todo");
    gestoCrupier("pagar");
    sonar("empate");
  } else if (pago > 0) {
    mostrarPila(pago, "Te devuelven", "parcial", "todo");
    gestoCrupier("pagar");
    sonar("empate");
  } else {                                      // el crupier recoge tu apuesta
    mostrarPila(apostado, "Apuesta perdida", "pierde");
    gestoCrupier("recoger");
    sonar("perder");
  }
  sesion.temporizadorPila = setTimeout(() => {
    if (!sesion.juego) return;
    mostrarPila(valorApuesta(), FORMULARIO_PROPIO.has(sesion.juego.id) ? "Elige tu cartón" : "Tu apuesta");
  }, 3800);
}

// Guantes blancos (vistos desde atrás). La mano izquierda es la derecha espejada.
let guantesCreados = 0;                         // cada guante necesita su propio degradado: si dos comparten id y uno está oculto, el otro sale hueco
function crearGuante(lado) {
  const id = "gb-" + lado + "-" + (++guantesCreados);
  const s = svg("svg", { viewBox: "0 0 120 170", class: "guante" + (lado === "izq" ? " espejo" : ""), "aria-hidden": "true" });
  const defs = svg("defs", {});
  const grad = svg("linearGradient", { id, x1: 0, y1: 0, x2: 1, y2: 1 });
  grad.appendChild(svg("stop", { offset: "0", "stop-color": "#ffffff" }));
  grad.appendChild(svg("stop", { offset: "1", "stop-color": "#d9d1e8" }));
  defs.appendChild(grad);
  s.appendChild(defs);
  const forma = (etiqueta, atributos) => {
    const e = svg(etiqueta, atributos);
    e.setAttribute("fill", "url(#" + id + ")");
    e.setAttribute("class", "g-forma");
    s.appendChild(e);
  };
  [[33, 30], [47, 18], [61, 26], [75, 44]].forEach(([x, y]) =>
    forma("rect", { x, y, width: 13.5, height: 92 - y, rx: 6.75 }));                       // 4 dedos
  forma("ellipse", { cx: 25, cy: 104, rx: 9.5, ry: 23, transform: "rotate(-32 25 104)" });   // pulgar
  forma("path", { d: "M33 138 L31 94 Q31 82 45 82 L75 82 Q89 82 89 94 L87 138 Z" });        // dorso de la mano
  [[47, 84, 48, 134], [61.5, 80, 61.5, 136], [76, 84, 75, 134]].forEach(([x1, y1, x2, y2]) =>
    s.appendChild(svg("path", { d: "M" + x1 + " " + y1 + " L" + x2 + " " + y2, class: "g-costura" })));   // costuras
  forma("rect", { x: 31, y: 136, width: 58, height: 30, rx: 7 });                            // puño
  s.appendChild(svg("path", { d: "M31 148 H89", class: "g-costura" }));
  s.appendChild(svg("circle", { cx: 60, cy: 157, r: 2.6, class: "g-boton" }));
  return s;
}

const CLASES_GESTO = ["g-apostar", "g-tocar", "g-barrer", "g-lanzar"];
function gesto(tipo) {                          // apostar · tocar · barrer · lanzar
  if (reducir) return;
  const mover = (id, clase) => {
    const m = $(id);
    if (!m) return;
    m.classList.remove(...CLASES_GESTO);
    void m.offsetWidth;                         // reinicia la animación aunque se repita el gesto
    m.classList.add(clase);
  };
  if (tipo === "barrer") mover("guante-izq", "g-barrer");
  else if (tipo === "lanzar") { mover("guante-izq", "g-lanzar"); mover("guante-der", "g-lanzar"); }
  else mover("guante-der", "g-" + tipo);
}

function gestoPara(accion) {
  const n = accion.toLowerCase();
  if (/plant|quedar|stand/.test(n)) return "barrer";
  if (/lanz|gir|tir|roll/.test(n)) return "lanzar";
  return "tocar";
}

// La base de la mesa: tus manos, el círculo de apuesta y las fichas. Se crea una vez, junto al formulario.
function construirBase() {
  const fieltro = document.querySelector(".fieltro");
  const formulario = $("apuesta");
  if (!fieltro || !formulario || $("pila")) return;
  const base = el("div", "base-mesa");
  const izq = el("div", "guante-caja");
  izq.id = "guante-izq";
  izq.appendChild(crearGuante("izq"));
  const der = el("div", "guante-caja");
  der.id = "guante-der";
  der.appendChild(crearGuante("der"));
  const zona = el("div", "zona-pila");
  const pila = el("div", "pila");
  pila.id = "pila";
  zona.appendChild(pila);
  base.append(izq, zona, der);
  fieltro.insertBefore(base, formulario);
  [izq, der].forEach((m) => m.addEventListener("animationend", () => m.classList.remove(...CLASES_GESTO)));
}

/* ---------- Crupier ---------- */
// Un crupier con antifaz dorado y guantes blancos, al otro lado de la mesa: reparte, paga y recoge.
function crearBusto() {
  const s = svg("svg", { viewBox: "0 0 200 130", class: "crupier-busto", "aria-hidden": "true" });
  const add = (etiqueta, atributos) => s.appendChild(svg(etiqueta, atributos));
  add("path", { d: "M18 130 L30 92 Q40 74 72 68 L128 68 Q160 74 170 92 L182 130 Z", class: "cr-chaleco" });
  add("path", { d: "M84 68 L100 118 L116 68 Z", class: "cr-camisa" });
  add("path", { d: "M84 68 L92 62 L100 74 Z M116 68 L108 62 L100 74 Z", class: "cr-camisa" });
  [96, 106, 116].forEach((y) => add("circle", { cx: 100, cy: y, r: 2.3, class: "cr-oro" }));
  add("path", { d: "M100 77 L82 68 L82 85 Z M100 77 L118 68 L118 85 Z", class: "cr-pajarita" });
  add("circle", { cx: 100, cy: 77, r: 4, class: "cr-pajarita" });
  add("rect", { x: 91, y: 52, width: 18, height: 18, rx: 4, class: "cr-cabeza" });
  add("ellipse", { cx: 100, cy: 34, rx: 24, ry: 29, class: "cr-cabeza" });
  add("path", { d: "M75 32 Q100 22 125 32 Q123 47 109 45 Q100 40 91 45 Q77 47 75 32 Z", class: "cr-antifaz" });
  add("ellipse", { cx: 90, cy: 36, rx: 5, ry: 3.2, class: "cr-ojo" });
  add("ellipse", { cx: 110, cy: 36, rx: 5, ry: 3.2, class: "cr-ojo" });
  add("path", { d: "M76 28 Q78 6 100 5 Q122 6 124 28 Q112 14 100 14 Q88 14 76 28 Z", class: "cr-pelo" });
  return s;
}

function crearManoCrupier(lado) {               // lado = en qué lado de la pantalla está
  const caja = el("div", "crupier-mano " + lado);
  caja.id = "crupier-" + lado;
  const giro = el("div", "crupier-guante");      // el guante se gira para que los dedos apunten a la mesa
  giro.appendChild(crearGuante(lado === "izq" ? "der" : "izq"));
  caja.appendChild(giro);
  return caja;
}

// El crupier solo atiende estas mesas; en las demás no hace falta.
const CON_CRUPIER = new Set(["blackjack", "dados", "ruleta", "ruleta_europea"]);

const CLASES_CRUPIER = ["c-repartir", "c-pagar", "c-recoger"];
function gestoCrupier(tipo) {                   // repartir · pagar · recoger
  if (reducir || ($("crupier") && $("crupier").hidden)) return;
  (tipo === "repartir" ? ["crupier-der"] : ["crupier-izq", "crupier-der"]).forEach((id) => {
    const m = $(id);
    if (!m) return;
    m.classList.remove(...CLASES_CRUPIER);
    void m.offsetWidth;
    m.classList.add("c-" + tipo);
  });
}

function construirCrupier() {
  const fieltro = document.querySelector(".fieltro");
  const titulo = $("titulo");
  if (!fieltro || !titulo || $("crupier")) return;
  const zona = el("div", "crupier-zona");
  zona.id = "crupier";
  zona.hidden = true;                           // se muestra solo en las mesas que lo usan
  const izq = crearManoCrupier("izq"), der = crearManoCrupier("der");
  zona.append(izq, crearBusto(), der);
  fieltro.insertBefore(zona, titulo);
  [izq, der].forEach((m) => m.addEventListener("animationend", () => m.classList.remove(...CLASES_CRUPIER)));
}

// Las fichas del premio salen de las manos del crupier y caen en tu círculo de apuesta
function volarFichas(monto, alLlegar) {
  const origen = $("crupier"), destino = $("pila");
  if (reducir || !origen || origen.hidden || !destino || !destino.animate) { if (alLlegar) alLlegar(); return; }
  const a = origen.getBoundingClientRect(), b = destino.getBoundingClientRect();
  const x0 = a.left + a.width / 2, y0 = a.top + a.height - 8;
  const x1 = b.left + b.width / 2, y1 = b.top + Math.min(b.height / 2, 70);
  const valores = [];
  descomponer(monto).forEach(({ valor, cantidad }) => { for (let i = 0; i < Math.min(cantidad, 3); i++) valores.push(valor); });
  const usadas = valores.slice(0, 7);
  usadas.forEach((valor, i) => {
    const f = crearFicha(valor, "volando");
    f.style.left = (x0 - 27) + "px";
    f.style.top = (y0 - 27) + "px";
    document.body.appendChild(f);
    const anim = f.animate([
      { transform: "translate(0, 0) scale(.8)", opacity: 0 },
      { transform: "translate(" + ((x1 - x0) * 0.5) + "px, " + ((y1 - y0) * 0.5 - 40) + "px) scale(1.05) rotate(180deg)", opacity: 1, offset: 0.55 },
      { transform: "translate(" + (x1 - x0) + "px, " + (y1 - y0) + "px) scale(1) rotate(360deg)", opacity: 1 },
    ], { duration: 650, delay: i * 80, easing: "ease-in-out", fill: "backwards" });
    anim.onfinish = () => { f.remove(); sonar("ficha", { suave: true }); };
  });
  setTimeout(() => { if (alLlegar) alLlegar(); }, 700 + usadas.length * 80);
}

/* ---------- Controles de sonido ---------- */
function iconoSonido(tipo) {
  const s = svg("svg", { viewBox: "0 0 24 24", class: "icono-sonido", "aria-hidden": "true" });
  if (tipo === "efectos") {
    s.appendChild(svg("polygon", { points: "3,9 7,9 12,5 12,19 7,15 3,15", class: "ic-relleno" }));
    s.appendChild(svg("path", { d: "M15.5 9 Q18 12 15.5 15", class: "ic-linea" }));
    s.appendChild(svg("path", { d: "M18 6.5 Q22.5 12 18 17.5", class: "ic-linea" }));
  } else {
    s.appendChild(svg("path", { d: "M9 17 V5 L19 3 V15", class: "ic-linea" }));
    s.appendChild(svg("circle", { cx: 7, cy: 17.5, r: 2.6, class: "ic-relleno" }));
    s.appendChild(svg("circle", { cx: 17, cy: 15.5, r: 2.6, class: "ic-relleno" }));
  }
  s.appendChild(svg("line", { x1: 4, y1: 21, x2: 21, y2: 3, class: "tachado" }));
  return s;
}

function actualizarControlesSonido() {
  const e = typeof Sonido !== "undefined" ? Sonido.estado() : { efectos: false, musica: false };
  [["efectos", "Efectos de sonido", e.efectos, "activados", "desactivados"],
   ["musica", "Música", e.musica, "activada", "desactivada"]].forEach(([clase, nombre, activo, si, no]) => {
    document.querySelectorAll(".sonido-btn." + clase).forEach((b) => {
      b.setAttribute("aria-pressed", String(activo));
      b.title = nombre + ": " + (activo ? si : no);
      b.setAttribute("aria-label", b.title);
    });
  });
}

function crearControlesSonido() {
  const caja = el("div", "sonido-controles");
  [["efectos", "alternarEfectos"], ["musica", "alternarMusica"]].forEach(([clase, metodo]) => {
    const b = el("button", "sonido-btn " + clase);
    b.type = "button";
    b.appendChild(iconoSonido(clase));
    b.addEventListener("click", () => { Sonido[metodo](); actualizarControlesSonido(); });
    caja.appendChild(b);
  });
  return caja;
}

function construirControlesSonido() {           // uno en la barra y otro en la portada
  if (typeof Sonido === "undefined") return;
  const cuenta = document.querySelector(".cuenta");
  if (cuenta) cuenta.prepend(crearControlesSonido());
  const portada = $("portada");
  if (portada) {
    const c = crearControlesSonido();
    c.classList.add("en-portada");
    portada.appendChild(c);
  }
  actualizarControlesSonido();
}

function rutaAccion(rondaId) { return "/api/rondas/" + encodeURIComponent(rondaId) + "/accion"; }

// Envía una acción de la ronda actual (con el bloqueo y los errores de ejecutar).
function accionar(nombre) {
  gesto(sesion.juego && sesion.juego.id === "ruleta_europea" ? "lanzar" : gestoPara(nombre));
  return ejecutar(() => api(rutaAccion(sesion.rondaId), "POST", { accion: nombre, parametros: {} }));
}

/* ---------- Piezas reutilizables ---------- */
// Una fila de piezas (cartas, dados...). Solo las que cambiaron respecto a lo último dibujado llevan animación.
function fila(clave, titulo, piezas, hueco) {
  const previas = sesion.vistas[clave] || [];
  const b = el("div", "mano");
  b.appendChild(el("h3", null, titulo));
  const f = el("div", "cartas");
  let orden = 0, repartio = false;
  piezas.forEach((p, i) => {
    if (previas[i] !== p.dataset.k) {            // pieza nueva en la mesa
      const retraso = orden++ * 120;
      if (!reducir) {
        p.classList.add("nueva");
        p.style.animationDelay = retraso + "ms";
      }
      if (p.classList.contains("carta")) {
        setTimeout(() => sonar("carta"), retraso);
        if (!repartio) { repartio = true; gestoCrupier("repartir"); }
      } else if (p.classList.contains("dado") && orden === 1) {
        setTimeout(() => sonar("dado"), clave === "casa" ? 450 : 0);   // un estruendo por tirada
      }
    }
    f.appendChild(p);
  });
  if (hueco) {                                  // huecos marcados en el fieltro donde caerán las piezas
    for (let i = piezas.length; i < hueco.n; i++) f.appendChild(el("div", "hueco " + hueco.clase));
  }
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

const HUECO_CARTA = { n: 2, clase: "hueco-carta" };
const HUECO_DADO = { n: 2, clase: "hueco-dado" };

function arcoTexto(texto, id) {                 // texto curvo impreso en el fieltro
  const s = svg("svg", { viewBox: "0 0 300 64", class: "arco-texto", "aria-hidden": "true" });
  s.appendChild(svg("path", { id, d: "M8 56 Q150 -14 292 56", fill: "none" }));
  const t = svg("text", {});
  const tp = svg("textPath", { href: "#" + id, startOffset: "50%", "text-anchor": "middle" });
  tp.setAttributeNS("http://www.w3.org/1999/xlink", "xlink:href", "#" + id);
  tp.textContent = texto;
  t.appendChild(tp);
  s.appendChild(t);
  return s;
}

function crearZapato() {                        // la caja de donde salen las cartas
  const z = el("div", "zapato");
  z.setAttribute("aria-hidden", "true");
  for (let i = 0; i < 3; i++) { const c = el("i"); c.style.setProperty("--n", String(i)); z.appendChild(c); }
  return z;
}

// e = null dibuja la mesa vacía (antes de apostar), con los huecos donde irán las cartas
function renderBlackjack(e, cont) {
  const d = e ? e.datos : { crupier: [], jugador: [] };
  const vc = e && e.terminada ? " · " + d.valorCrupier : "";
  const vj = e ? " · " + d.valorJugador : "";
  const mesa = el("div", "mesa-juego mesa-bj");
  mesa.appendChild(crearZapato());
  mesa.appendChild(arcoTexto("BLACKJACK", "arco-bj"));
  mesa.appendChild(fila("crupier", "Crupier" + vc, d.crupier.map(carta), HUECO_CARTA));
  mesa.appendChild(fila("jugador", "Tú" + vj, d.jugador.map(carta), HUECO_CARTA));
  cont.appendChild(mesa);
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
  const d = e ? e.datos : {};
  const mesa = el("div", "mesa-juego mesa-dados");
  mesa.appendChild(el("div", "mesa-dados-titulo", "PISTA DE DADOS"));
  mesa.appendChild(fila("casa", "Casa" + (d.totalCasa !== undefined ? " · " + d.totalCasa : ""), (d.casa || []).map(dado), HUECO_DADO));
  mesa.appendChild(fila("jugador", "Tú" + (d.totalJugador !== undefined ? " · " + d.totalJugador : ""), (d.jugador || []).map(dado), HUECO_DADO));
  cont.appendChild(mesa);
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
      const giro = setInterval(() => {
        ponerSimbolo(n, CLAVES_SLOT[Math.floor(Math.random() * CLAVES_SLOT.length)]);
        if (i === 0) sonar("giro");
      }, 70);
      setTimeout(() => {
        clearInterval(giro);
        n.classList.remove("girando");
        ponerSimbolo(n, final[i]);
        n.classList.add("para");
        sonar("parada");
        if (i === nodos.length - 1) { cerrar(); resolver(); }
      }, 900 + i * 450);
    });
  });
}

/* ---------- Ruleta de premios ---------- */
const SVG_NS = "http://www.w3.org/2000/svg";

function svg(etiqueta, atributos) {
  const e = document.createElementNS(SVG_NS, etiqueta);
  Object.keys(atributos || {}).forEach((k) => e.setAttribute(k, atributos[k]));
  return e;
}

function puntoRueda(angulo, radio) {            // ángulo en grados, en sentido horario desde arriba
  const r = (angulo * Math.PI) / 180;
  return [(100 + radio * Math.sin(r)).toFixed(2), (100 - radio * Math.cos(r)).toFixed(2)];
}

function claseCasilla(porcentaje) {
  if (porcentaje > 100) return "gana";
  if (porcentaje === 100) return "neutra";
  return porcentaje === 0 ? "todo" : "pierde";
}

function crearRueda(casillas, fino) {
  const paso = 360 / casillas.length;
  const rueda = svg("svg", { viewBox: "0 0 200 200", class: "rueda-giro" + (fino ? " fino" : ""), role: "img", "aria-label": "Ruleta de premios" });
  casillas.forEach((c, i) => {
    const [x1, y1] = puntoRueda(i * paso - paso / 2, 96);
    const [x2, y2] = puntoRueda(i * paso + paso / 2, 96);
    const clase = c.clase;
    rueda.appendChild(svg("path", { d: "M100 100 L" + x1 + " " + y1 + " A96 96 0 0 1 " + x2 + " " + y2 + " Z", class: "casilla " + clase }));
    const t = svg("text", { x: 184, y: 103, "text-anchor": "end", transform: "rotate(" + (i * paso - 90) + " 100 100)", class: "casilla-texto " + clase });
    t.textContent = c.etiqueta;
    rueda.appendChild(t);
  });
  rueda.appendChild(svg("circle", { cx: 100, cy: 100, r: 97, class: "rueda-borde" }));
  rueda.appendChild(svg("circle", { cx: 100, cy: 100, r: 13, class: "rueda-centro" }));
  return rueda;
}

function leyendaRueda(casillas) {               // cuántas casillas hay de cada tipo, calculado desde el backend
  const grupos = new Map();
  casillas.forEach((c) => {
    if (!grupos.has(c.etiqueta)) grupos.set(c.etiqueta, { c, n: 0 });
    grupos.get(c.etiqueta).n++;
  });
  const ul = el("ul", "pagos leyenda");
  [...grupos.values()]
    .sort((a, b) => b.c.porcentaje - a.c.porcentaje)
    .forEach(({ c, n }) => {
      const li = el("li");
      li.appendChild(el("span", "punto " + claseCasilla(c.porcentaje)));
      li.appendChild(document.createTextNode(c.etiqueta + " · " + n + " de " + casillas.length));
      ul.appendChild(li);
    });
  return ul;
}

// Gira la rueda hasta dejar la casilla `indice` arriba (donde apunta el puntero).
// Devuelve una Promise que termina cuando la rueda frena, o null si no hay que animar.
function animarRueda(rueda, indice, total, clave) {
  const paso = 360 / total;
  const azar = reducir ? 0 : (Math.random() - 0.5) * paso * 0.6;    // solo visual: cae en cualquier punto de la casilla
  const destino = 360 * 5 - indice * paso + azar;                    // 5 vueltas y retrocede `indice` casillas
  const repetido = sesion.vistas[clave] === indice;
  sesion.vistas[clave] = indice;
  if (repetido || reducir) {
    rueda.style.transform = "rotate(" + destino + "deg)";
    return null;
  }
  void rueda.offsetWidth;                       // fija el punto de partida para que la transición arranque
  sonar("rueda", { dur: 4.2, ticks: 5 * total + indice });
  rueda.style.transition = "transform 4.2s cubic-bezier(.12, .6, .12, 1)";
  rueda.style.transform = "rotate(" + destino + "deg)";
  return new Promise((resolver) => setTimeout(resolver, 4400));
}

function renderRuleta(e, cont) {
  const d = e.datos;
  const caja = el("div", "rueda");
  const rueda = crearRueda(d.casillas.map((c) => ({ etiqueta: c.etiqueta, clase: claseCasilla(c.porcentaje) })));
  caja.appendChild(rueda);
  caja.appendChild(el("div", "puntero"));
  cont.appendChild(caja);
  cont.appendChild(leyendaRueda(d.casillas));
  if (d.casilla === undefined) return null;     // aún no se ha girado

  return animarRueda(rueda, d.casilla, d.casillas.length, "ruleta");
}

/* ---------- Carrera de caballos ---------- */
function renderCarreras(e, cont) {
  const d = e.datos;
  const pista = el("div", "pista");
  const carriles = {};
  d.caballos.forEach((nombre) => {
    const carril = el("div", "carril");
    const etiqueta = nombre.charAt(0).toUpperCase() + nombre.slice(1);
    carril.appendChild(el("span", "carril-nombre " + nombre, (d.elegido === nombre ? "★ " : "") + etiqueta));
    const via = el("div", "via");
    const caballo = el("span", "caballo " + nombre, "♞\uFE0E");
    caballo.setAttribute("aria-hidden", "true");
    via.appendChild(caballo);
    via.appendChild(el("span", "meta"));
    carril.appendChild(via);
    if (d.elegido === nombre) carril.classList.add("elegido");
    pista.appendChild(carril);
    carriles[nombre] = { carril, caballo };
  });
  cont.appendChild(pista);
  if (!d.pasos) return null;                    // aún no se ha elegido caballo

  // La carrera ya está decidida en el servidor: aquí solo se reproduce paso a paso.
  const tope = Math.max(...d.pasos.flat());
  const poner = (k) => d.caballos.forEach((nombre, i) =>
    carriles[nombre].caballo.style.setProperty("--p", String(d.pasos[k][i] / tope)));
  const cerrar = () => carriles[d.ganador].carril.classList.add("ganador");

  const clave = d.pasos.length + d.ganador;
  const repetido = sesion.vistas.carrera === clave;
  sesion.vistas.carrera = clave;
  if (repetido || reducir) {
    poner(d.pasos.length - 1);
    cerrar();
    return null;
  }
  return new Promise((resolver) => {
    let k = 0;
    const reloj = setInterval(() => {
      poner(k++);
      sonar("casco");
      if (k >= d.pasos.length) {
        clearInterval(reloj);
        setTimeout(() => { cerrar(); resolver(); }, 450);
      }
    }, 160);
  });
}

/* ---------- Ruleta europea ---------- */
function describirApuesta(nombre, pagos) {
  const m = /^(pleno|docena|columna)_(\d+)$/.exec(nombre);
  if (m) {
    if (m[1] === "pleno") return "Número " + m[2] + " (paga ×" + pagos.pleno + ")";
    if (m[1] === "docena") return m[2] + "ª docena (paga ×" + pagos.docena + ")";
    return "Columna " + m[2] + " (paga ×" + pagos.columna + ")";
  }
  const textos = { rojo: "Rojo", negro: "Negro", par: "Par", impar: "Impar", falta: "Falta (1–18)", pasa: "Pasa (19–36)" };
  return (textos[nombre] || nombre) + " (paga ×" + pagos.simple + ")";
}

function renderRuletaEuropea(e, cont) {
  const d = e.datos;
  const rojos = new Set(d.rojos);
  const colorDe = (n) => (n === 0 ? "verde" : rojos.has(n) ? "rojo" : "negro");

  const caja = el("div", "rueda");
  const rueda = crearRueda(d.orden.map((n) => ({ etiqueta: String(n), clase: colorDe(n) })), true);
  caja.appendChild(rueda);
  caja.appendChild(el("div", "puntero"));
  cont.appendChild(caja);

  const resumen = el("p", "resumen-apuesta");
  const girar = el("button", "girar", "Girar");
  girar.type = "button";
  const controles = el("div", "controles-ruleta");
  controles.appendChild(resumen);
  controles.appendChild(girar);
  cont.appendChild(controles);

  // Mesa de apuestas: cada celda es una acción ("pleno_17", "rojo", "docena_2"...)
  const celdas = {};
  const tapete = el("div", "tapete");
  const celda = (nombre, texto, clase, columna, fila, ancho) => {
    const b = el("button", "celda " + clase, texto);
    b.type = "button";
    b.title = describirApuesta(nombre, d.pagos);
    b.style.gridColumn = String(columna) + (ancho ? " / span " + ancho : "");
    b.style.gridRow = String(fila);
    b.addEventListener("click", () => {
      if (e.terminada) return;
      sonar("ficha", { suave: true });
      Object.values(celdas).forEach((c) => c.classList.remove("sel"));
      b.classList.add("sel");
      sesion.vistas.eleccion = nombre;
      refrescar();
    });
    celdas[nombre] = b;
    tapete.appendChild(b);
  };
  celda("pleno_0", "0", "verde", 1, "1 / span 3");
  for (let n = 1; n <= 36; n++) {
    celda("pleno_" + n, String(n), colorDe(n), 2 + Math.floor((n - 1) / 3), 3 - ((n - 1) % 3));
  }
  [3, 2, 1].forEach((c, i) => celda("columna_" + c, "2:1", "fuera", 14, i + 1));
  [1, 2, 3].forEach((x, i) => celda("docena_" + x, x + "ª docena", "fuera", 2 + i * 4, 4, 4));
  [["falta", "1–18", "fuera"], ["par", "Par", "fuera"], ["rojo", "Rojo", "rojo"],
   ["negro", "Negro", "negro"], ["impar", "Impar", "fuera"], ["pasa", "19–36", "fuera"]]
    .forEach(([nombre, texto, clase], i) => celda(nombre, texto, clase, 2 + i * 2, 5, 2));
  const envoltura = el("div", "tapete-caja");
  envoltura.appendChild(tapete);
  cont.appendChild(envoltura);

  const refrescar = () => {
    const elegida = e.terminada ? d.eleccion : sesion.vistas.eleccion;
    if (elegida && celdas[elegida]) celdas[elegida].classList.add("sel");
    girar.hidden = e.terminada;
    girar.classList.toggle("inactivo", !elegida);
    resumen.textContent = elegida ? "Tu apuesta: " + describirApuesta(elegida, d.pagos) : "Toca la mesa para elegir tu apuesta.";
  };
  girar.addEventListener("click", () => {
    if (sesion.vistas.eleccion && !e.terminada) accionar(sesion.vistas.eleccion);
  });
  refrescar();
  if (!e.terminada) return null;

  const marcar = () => celdas["pleno_" + d.numero].classList.add("salio");
  const espera = animarRueda(rueda, d.orden.indexOf(d.numero), d.orden.length, "ruletaEuropea");
  if (!espera) { marcar(); return null; }
  return espera.then(marcar);
}

/* ---------- Cohete (crash) ---------- */
let crashActivo = null;
function detenerCrash() {
  motor("detener");
  if (crashActivo) { crashActivo.vivo = false; crashActivo = null; }
}
function formatoX(centesimas) { return "×" + (centesimas / 100).toFixed(2); }

function estrella(cx, cy, r1, r2, puntas) {
  const pts = [];
  for (let i = 0; i < puntas * 2; i++) {
    const r = i % 2 === 0 ? r1 : r2;
    const a = (Math.PI * i) / puntas - Math.PI / 2;
    pts.push((cx + r * Math.cos(a)).toFixed(1) + "," + (cy + r * Math.sin(a)).toFixed(1));
  }
  return pts.join(" ");
}

// Gráfico del multiplicador. k = crecimiento por segundo: multiplicador = e^(k·t).
function crearGraficoCohete(k) {
  const W = 320, H = 180, X0 = 34, X1 = 310, Y0 = 152, Y1 = 14;
  const grafico = svg("svg", { viewBox: "0 0 " + W + " " + H, class: "cohete-grafico", role: "img", "aria-label": "Gráfico del cohete" });
  const guias = svg("g", {});
  const futuro = svg("polyline", { class: "cohete-futuro", fill: "none" });
  const curva = svg("polyline", { class: "cohete-curva", fill: "none" });
  const nave = svg("g", {});
  grafico.appendChild(guias);
  grafico.appendChild(svg("path", { d: "M" + X0 + " " + Y1 + " V" + Y0 + " H" + X1, class: "cohete-ejes", fill: "none" }));
  grafico.appendChild(futuro);
  grafico.appendChild(curva);
  grafico.appendChild(nave);

  function pintarNave(x, y, angulo, llama) {
    nave.replaceChildren();
    const g = svg("g", { transform: "translate(" + x.toFixed(1) + " " + y.toFixed(1) + ") rotate(" + angulo.toFixed(1) + ") scale(1.15)" });
    if (llama) g.appendChild(svg("path", { d: "M-8 -2 L-18 0 L-8 2 Z", class: "nave-llama" }));
    g.appendChild(svg("path", { d: "M-3 -4 L-10 -10 L-8 -3 Z M-3 4 L-10 10 L-8 3 Z", class: "nave-aleta" }));
    g.appendChild(svg("path", { d: "M11 0 C5 -5 -3 -5 -8 -3 L-8 3 C-3 5 5 5 11 0 Z", class: "nave-cuerpo" }));
    nave.appendChild(g);
  }

  // t: segundos desde el despegue. o: { caidaT (si ya se sabe), estallo, cobrado }
  function pintar(t, o) {
    const tAhora = Math.max(t, 0);
    const tCaida = o.caidaT || 0;
    const extension = Math.max(tAhora, tCaida);
    const tMax = Math.max(6, extension * 1.12);                        // los ejes se "alejan" al subir
    const mMax = Math.max(2, Math.exp(k * extension) * 1.12);
    const px = (tt) => X0 + ((X1 - X0) * tt) / tMax;
    const py = (m) => Y0 - ((Y0 - Y1) * (m - 1)) / (mMax - 1);
    const tramo = (desde, hasta) => {
      const pts = [];
      for (let i = 0; i <= 60; i++) {
        const tt = desde + ((hasta - desde) * i) / 60;
        pts.push(px(tt).toFixed(1) + "," + py(Math.exp(k * tt)).toFixed(1));
      }
      return pts.join(" ");
    };

    guias.replaceChildren();
    [1.5, 2, 3, 5, 10, 20, 50, 100].filter((m) => m < mMax).forEach((m) => {
      guias.appendChild(svg("line", { x1: X0, x2: X1, y1: py(m).toFixed(1), y2: py(m).toFixed(1), class: "cohete-guia" }));
      const txt = svg("text", { x: X0 - 4, y: (py(m) + 3).toFixed(1), "text-anchor": "end", class: "cohete-eje-texto" });
      txt.textContent = "×" + m;
      guias.appendChild(txt);
    });

    curva.setAttribute("points", tramo(0, tAhora));
    futuro.setAttribute("points", tCaida > tAhora ? tramo(tAhora, tCaida) : "");
    const x = px(tAhora), y = py(Math.exp(k * tAhora));
    if (o.estallo) {
      nave.replaceChildren();
      nave.appendChild(svg("polygon", { points: estrella(x, y, 15, 7, 8), class: "explosion" }));
    } else {
      const dx = (X1 - X0) / tMax;
      const dy = (-(Y0 - Y1) * k * Math.exp(k * tAhora)) / (mMax - 1);
      pintarNave(x, y, (Math.atan2(dy, dx) * 180) / Math.PI, !o.cobrado);
      if (tCaida > tAhora) {                                           // tras cobrar: dónde habría explotado
        nave.appendChild(svg("polygon", { points: estrella(px(tCaida), py(Math.exp(k * tCaida)), 9, 4, 8), class: "explosion fantasma" }));
      }
    }
  }
  return { svg: grafico, pintar };
}

function renderCrash(e, cont) {
  detenerCrash();
  const d = e.datos;
  const k = d.crecimiento / 1000;

  const caja = el("div", "cohete");
  const marcador = el("div", "cohete-marcador", "×1.00");
  const grafico = crearGraficoCohete(k);
  const estado = el("div", "cohete-estado");
  caja.appendChild(marcador);
  caja.appendChild(grafico.svg);
  caja.appendChild(estado);
  cont.appendChild(caja);

  if (e.terminada) {                            // ronda cerrada: se dibuja el resultado final
    const caidaT = Math.log(d.caida / 100) / k;
    if (sesion.vistas.sonidoCohete !== sesion.rondaId) {   // suena una sola vez por ronda
      sesion.vistas.sonidoCohete = sesion.rondaId;
      sonar(d.cobro !== undefined ? "ding" : "explosion");
    }
    if (d.cobro !== undefined) {
      marcador.textContent = formatoX(d.cobro);
      marcador.classList.add("cobrado");
      estado.textContent = "Habría explotado en " + formatoX(d.caida);
      grafico.pintar(Math.log(d.cobro / 100) / k, { caidaT, cobrado: true });
    } else {
      marcador.textContent = formatoX(d.caida);
      marcador.classList.add("estallo");
      estado.textContent = "¡El cohete explotó!";
      grafico.pintar(caidaT, { estallo: true });
    }
    return null;
  }

  // Ronda en vuelo. El servidor es el dueño del reloj: aquí solo se dibuja y se pregunta ("ver").
  const controles = el("div", "cohete-controles");
  const boton = el("button", "retirar", "Retirar");
  boton.type = "button";
  const etiquetaAuto = el("label", "cohete-auto", "Retirar solo en ×");
  const auto = el("input");
  auto.type = "number"; auto.min = "1.01"; auto.step = "0.1"; auto.placeholder = "2.00";
  auto.value = sesion.vistas.auto || "";
  auto.addEventListener("input", () => { sesion.vistas.auto = auto.value; });
  etiquetaAuto.appendChild(auto);
  controles.appendChild(boton);
  controles.appendChild(etiquetaAuto);
  caja.appendChild(controles);

  const ctrl = { vivo: true };
  crashActivo = ctrl;
  let base = performance.now() - d.tiempoMs;    // instante local en que despega el cohete
  let enviado = false, consultando = false, ultima = 0;
  let ultimoBip = null, despegado = false;

  const retirar = () => {
    if (enviado || !ctrl.vivo) return;
    enviado = true;
    accionar("retirar").then(() => { if (ctrl.vivo) enviado = false; });   // si falló, se puede volver a intentar
  };
  boton.addEventListener("click", retirar);

  async function consultar() {
    consultando = true;
    const salida = performance.now();
    try {
      const r = await api(rutaAccion(sesion.rondaId), "POST", { accion: "ver", parametros: {} });
      if (!ctrl.vivo) return;
      if (r.estado.terminada) { ctrl.vivo = false; await dibujarRonda(r); return; }
      const llegada = performance.now();
      base = llegada - (r.estado.datos.tiempoMs + (llegada - salida) / 2);   // re-sincroniza con el servidor
    } catch (err) { /* un fallo suelto de red no debe romper la animación */ }
    finally { consultando = false; }
  }

  function cuadro(ahora) {
    if (!ctrl.vivo) return;
    const t = (ahora - base) / 1000;
    const centi = t < 0 ? 100 : Math.floor(Math.exp(k * t) * 100);
    marcador.textContent = formatoX(centi);
    if (t < 0) {
      const faltan = Math.ceil(-t);
      if (faltan !== ultimoBip) { ultimoBip = faltan; sonar("bip"); }   // 3, 2, 1
      estado.textContent = "Despegue en " + (-t).toFixed(1) + " s";
      boton.textContent = "Retirar";
      boton.classList.add("inactivo");
    } else {
      if (!despegado) { despegado = true; sonar("despegue"); motor("iniciar"); }
      motor("ajustar", centi / 100);                // el motor suena más agudo al subir
      estado.textContent = "En vuelo";
      boton.textContent = "Retirar " + formatoX(centi);
      boton.classList.toggle("inactivo", enviado);
    }
    grafico.pintar(t, {});
    const meta = Number(auto.value);
    if (t >= 0 && meta >= 1.01 && centi >= Math.round(meta * 100)) retirar();
    if (!consultando && ahora - ultima > 250) { ultima = ahora; consultar(); }
    requestAnimationFrame(cuadro);
  }
  requestAnimationFrame(cuadro);
  return null;
}

/* ---------- Raspa y gana ---------- */
// Deben coincidir con los niveles de Raspa.java (el servidor elige el cartón según lo pagado).
const RASPA_NIVELES = [
  { id: "papel", nombre: "Papel", precio: 500, max: 50, emblema: "TREBOL" },
  { id: "plata", nombre: "Plata", precio: 1000, max: 100, emblema: "ESTRELLA" },
  { id: "oro", nombre: "Oro", precio: 1500, max: 250, emblema: "CORONA" },
];

// Figuras del cartón (se dibujan en SVG; los colores están en estilos.css)
function crearFigura(id) {
  const s = svg("svg", { viewBox: "0 0 40 40", class: "figura figura-" + id.toLowerCase(), "aria-hidden": "true" });
  const add = (etiqueta, atributos) => s.appendChild(svg(etiqueta, atributos));
  switch (id) {
    case "TREBOL":
      add("circle", { cx: 20, cy: 12, r: 8 });
      add("circle", { cx: 12, cy: 23, r: 8 });
      add("circle", { cx: 28, cy: 23, r: 8 });
      add("path", { d: "M18.5 24 L17 36 L23 36 L21.5 24 Z" });
      break;
    case "CORAZON":
      add("path", { d: "M20 35 C5 25 3 11 13 8.5 C17 7.6 20 10 20 12.5 C20 10 23 7.6 27 8.5 C37 11 35 25 20 35 Z" });
      break;
    case "DIAMANTE":
      add("polygon", { points: "20,36 3,15 10,5 30,5 37,15" });
      add("path", { d: "M3 15 H37 M10 5 L15 15 L20 36 L25 15 L30 5 M15 15 L20 5 L25 15", class: "facetas", fill: "none" });
      break;
    case "ESTRELLA":
      add("polygon", { points: estrella(20, 21, 17, 7.5, 5) });
      break;
    case "CORONA":
      add("path", { d: "M4 31 L4 11 L13 20 L20 7 L27 20 L36 11 L36 31 Z" });
      add("rect", { x: 4, y: 31, width: 32, height: 5, rx: 1.5, class: "base" });
      [[4, 10], [20, 6], [36, 10]].forEach(([cx, cy]) => add("circle", { cx, cy, r: 2.6, class: "joya" }));
      break;
    default: {                                  // SIETE
      const t = svg("text", { x: 20, y: 33, "text-anchor": "middle" });
      t.textContent = "7";
      s.appendChild(t);
    }
  }
  return s;
}

// Ilustración del boleto en el mostrador: logo, mini-rejilla cubierta y el emblema del cartón
function arteBoleto(n) {
  const arte = el("div", "boleto-arte");
  arte.appendChild(el("span", "boleto-logo", "RASPA Y GANA"));
  const cuerpo = el("div", "boleto-cuerpo");
  const mini = el("div", "boleto-mini");
  for (let i = 0; i < 9; i++) mini.appendChild(el("i"));
  cuerpo.appendChild(mini);
  const emblema = el("div", "boleto-emblema");
  emblema.appendChild(crearFigura(n.emblema));
  cuerpo.appendChild(emblema);
  arte.appendChild(cuerpo);
  return arte;
}

function mostradorRaspa() {
  const caja = el("div", "mostrador");
  caja.appendChild(el("h3", null, "Elige tu cartón"));
  const fila = el("div", "boletos");
  const j = sesion.jugador;
  RASPA_NIVELES.forEach((n) => {
    const b = el("button", "boleto " + n.id);
    b.type = "button";
    b.appendChild(arteBoleto(n));
    b.appendChild(el("span", "boleto-nombre", n.nombre));
    b.appendChild(el("span", "boleto-precio", n.precio.toLocaleString("es") + " " + unidad(n.precio)));
    b.appendChild(el("span", "boleto-texto", "Premio máximo ×" + n.max));
    const fuera = !!j && (n.precio < j.apuestaMinima || n.precio > j.apuestaMaxima);
    if (fuera) {
      b.classList.add("inactivo");
      b.appendChild(el("span", "boleto-aviso", "Fuera del límite de apuesta"));
    }
    b.addEventListener("click", () => {
      if (!fuera) return comprarRaspa(n.precio);
      mostrarError("El cartón " + n.nombre + " cuesta " + n.precio + " y la apuesta permitida va de " + j.apuestaMinima + " a " + j.apuestaMaxima + ".");
    });
    fila.appendChild(b);
  });
  caja.appendChild(fila);
  return caja;
}

// Comprar = pagar el cartón (nueva ronda) y pedir el cartón raspable (acción "raspar").
function comprarRaspa(precio) {
  sesion.apuesta = precio;
  gesto("apostar");
  sonar("fichas");
  ejecutar(async () => {
    const r = await api("/api/rondas", "POST", { juego: sesion.juego.id, monto: precio });
    await dibujarRonda(r);                      // cartón cubierto; si el paso siguiente fallara, queda el botón «Raspar»
    return api(rutaAccion(r.rondaId), "POST", { accion: "raspar", parametros: {} });
  });
}

// Lámina que cubre las casillas (látex gris en el papel, plata, oro)
const LATEX = {
  papel: { base: ["#aaa5b6", "#857f94"], puntos: ["#c3bece", "#6f6a82"], texto: "rgba(40,30,60,.5)" },
  plata: { base: ["#f3f5f9", "#a5adbd"], puntos: ["#ffffff", "#8a92a3"], texto: "rgba(40,45,60,.5)" },
  oro: { base: ["#f8e2a2", "#b3872a"], puntos: ["#fff4c9", "#8d681a"], texto: "rgba(70,45,5,.5)" },
};

function pintarLatex(g, nivel) {
  const t = LATEX[nivel] || LATEX.oro;
  const grad = g.createLinearGradient(0, 0, 300, 300);
  grad.addColorStop(0, t.base[0]);
  grad.addColorStop(0.5, t.base[1]);
  grad.addColorStop(1, t.base[0]);
  g.fillStyle = grad;
  g.fillRect(0, 0, 300, 300);
  for (let i = 0; i < 1600; i++) {              // granulado del látex
    g.fillStyle = t.puntos[i % 2];
    g.globalAlpha = 0.28;
    g.fillRect(Math.random() * 300, Math.random() * 300, 2, 2);
  }
  g.globalAlpha = 1;
  g.strokeStyle = "rgba(255,255,255,.16)";
  g.lineWidth = 5;
  for (let x = -300; x < 300; x += 24) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 300, 300); g.stroke(); }
  g.strokeStyle = "rgba(0,0,0,.2)";             // se intuyen las 9 casillas debajo
  g.lineWidth = 2;
  [100, 200].forEach((k) => {
    g.beginPath(); g.moveTo(k, 0); g.lineTo(k, 300); g.stroke();
    g.beginPath(); g.moveTo(0, k); g.lineTo(300, k); g.stroke();
  });
  g.fillStyle = t.texto;
  g.font = "700 32px Georgia, serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText("RASPA AQUÍ", 150, 150);
}

function renderRaspa(e, cont) {
  const d = e.datos;
  const casillas = d.casillas;                  // no existe hasta que se pide el cartón
  const tarjeta = el("div", "raspa " + d.nivel);

  const cabecera = el("div", "raspa-cabecera");
  cabecera.appendChild(el("span", "raspa-logo", "RASPA Y GANA"));
  cabecera.appendChild(el("span", "raspa-nombre", "Cartón " + d.nombreNivel));
  tarjeta.appendChild(cabecera);
  tarjeta.appendChild(el("p", "raspa-regla", "Junta 3 figuras iguales y ganas el premio indicado. Si no, pierdes el cartón."));

  const marco = el("div", "raspa-marco");
  const rejilla = el("div", "raspa-rejilla");
  const celdas = [];
  for (let i = 0; i < 9; i++) {
    const c = el("div", "raspa-celda");
    if (casillas) c.appendChild(crearFigura(casillas[i]));
    celdas.push(c);
    rejilla.appendChild(c);
  }
  marco.appendChild(rejilla);
  tarjeta.appendChild(marco);

  const tabla = el("ul", "raspa-premios");        // lo que paga cada figura en este cartón
  const filas = {};
  (d.premios || []).forEach((p) => {
    const li = el("li");
    li.appendChild(crearFigura(p.figura));
    li.appendChild(el("span", null, "×" + p.multiplicador));
    filas[p.figura] = li;
    tabla.appendChild(li);
  });
  tarjeta.appendChild(tabla);
  cont.appendChild(tarjeta);

  const lienzo = document.createElement("canvas");
  lienzo.width = 300;
  lienzo.height = 300;
  lienzo.className = "raspa-lienzo";
  const marcarPremio = () => {
    if (!d.premio) return;
    sonar("brillo");
    celdas.forEach((c, i) => { if (casillas[i] === d.premio) c.classList.add("premio"); });
    if (filas[d.premio]) filas[d.premio].classList.add("premio");
  };

  if (!casillas) {                              // cartón pagado, aún sin figuras: solo la lámina (aspecto idéntico)
    marco.appendChild(lienzo);
    pintarLatex(lienzo.getContext("2d"), d.nivel);
    lienzo.classList.add("pasivo");
    return null;
  }
  const repetido = sesion.vistas.raspa === sesion.rondaId;
  sesion.vistas.raspa = sesion.rondaId;
  if (repetido) { marcarPremio(); return null; }

  marco.appendChild(lienzo);
  const g = lienzo.getContext("2d");
  pintarLatex(g, d.nivel);
  g.globalCompositeOperation = "destination-out";   // a partir de aquí, lo que se dibuja BORRA la lámina
  g.strokeStyle = "#000";
  g.lineWidth = 36;
  g.lineCap = "round";
  g.lineJoin = "round";

  return new Promise((resolver) => {
    let listo = false, rascando = false, ultimo = null, movimientos = 0, ultimoRoce = 0;
    const ayuda = el("p", "raspa-ayuda", "Raspa con el mouse (o con el dedo) para descubrir las figuras.");
    const boton = el("button", "secundario", "Revelar todo");
    boton.type = "button";
    const terminar = () => {
      if (listo) return;
      listo = true;
      boton.remove();
      ayuda.remove();
      lienzo.classList.add("desvanecer");
      marcarPremio();
      setTimeout(() => lienzo.remove(), 550);
      setTimeout(resolver, 750);                // el resultado y el saldo aparecen cuando ya se ve el cartón
    };
    boton.addEventListener("click", terminar);
    tarjeta.appendChild(ayuda);
    tarjeta.appendChild(boton);
    sesion.alSalir.push(terminar);

    const comprobar = () => {
      const px = g.getImageData(0, 0, lienzo.width, lienzo.height).data;
      let total = 0, vacios = 0;
      for (let i = 3; i < px.length; i += 32) { total++; if (px[i] < 40) vacios++; }   // 1 de cada 8 píxeles
      if (vacios / total > 0.55) terminar();
    };
    const punto = (ev) => {
      const r = lienzo.getBoundingClientRect();
      return [((ev.clientX - r.left) * lienzo.width) / r.width, ((ev.clientY - r.top) * lienzo.height) / r.height];
    };
    const raspar = (ev) => {
      const [x, y] = punto(ev);
      const ahora = performance.now();
      if (ahora - ultimoRoce > 45) {              // un roce cada instante, no uno por píxel
        ultimoRoce = ahora;
        sonar("raspar", { fuerza: ultimo ? Math.min(2, 0.5 + Math.hypot(x - ultimo[0], y - ultimo[1]) / 30) : 1 });
      }
      g.beginPath();
      g.moveTo(ultimo ? ultimo[0] : x, ultimo ? ultimo[1] : y);
      g.lineTo(x + 0.01, y);
      g.stroke();
      ultimo = [x, y];
      if (++movimientos % 6 === 0) comprobar();
    };
    lienzo.addEventListener("pointerdown", (ev) => {
      rascando = true;
      ultimo = null;
      try { lienzo.setPointerCapture(ev.pointerId); } catch (err) { /* el puntero ya no está activo */ }
      raspar(ev);
    });
    lienzo.addEventListener("pointermove", (ev) => { if (rascando) raspar(ev); });
    const soltar = () => { rascando = false; ultimo = null; comprobar(); };
    lienzo.addEventListener("pointerup", soltar);
    lienzo.addEventListener("pointercancel", soltar);
  });
}

/* ---------- Genérico y registro de juegos ---------- */
function renderGenerico(e, cont) { cont.appendChild(el("pre", "texto-estado", e.texto)); }

const RENDERIZADORES = { blackjack: renderBlackjack, dados: renderDados, tragamonedas: renderTragamonedas, ruleta: renderRuleta, carreras: renderCarreras,
  ruleta_europea: renderRuletaEuropea, crash: renderCrash, raspa: renderRaspa };
const ICONOS = { blackjack: "♠", dados: "⚄", tragamonedas: "7", ruleta: "◎", carreras: "♞\uFE0E",
  ruleta_europea: "0", crash: "↗", raspa: "✦" };
const DESCRIPCIONES = {
  blackjack: "Acércate a 21 sin pasarte y supera al crupier.",
  dados: "Dos dados contra la casa: gana el total más alto.",
  tragamonedas: "Tres carretes y premios por cada combinación.",
  ruleta: "Gira la rueda: dobles, triples y también tropiezos.",
  carreras: "Elige el color de tu caballo y mira la carrera.",
  ruleta_europea: "La clásica de 37 casillas: números, colores, docenas y más.",
  crash: "El multiplicador sube… retira antes de que el cohete explote.",
  raspa: "Cartones de papel, plata y oro: junta 3 figuras iguales y rasca tú mismo.",
};

// Juegos con interfaz propia (el resto usa los botones y el formulario de apuesta genéricos)
const INICIOS_MESA = { blackjack: renderBlackjack, dados: renderDados };   // mesa vacía antes de apostar
const SIN_BOTONES = new Set(["ruleta_europea", "crash"]);   // dibujan ellos mismos sus acciones
const FORMULARIO_PROPIO = new Set(["raspa"]);               // eligen el precio con su propio mostrador
const PIE = {                                                // contenido extra debajo del resultado
  raspa: (e, cont) => { if (e.terminada) cont.appendChild(mostradorRaspa()); },
};

/* ---------- Códigos promocionales ---------- */
// Ventana emergente para canjear códigos. Se abre desde la portada y desde la selección de juegos.
const codigosUI = { abierto: false, origen: null };

function mensajeCodigo(texto, tipo) {
  const m = $("codigos-mensaje");
  m.textContent = texto;
  m.className = "codigos-mensaje" + (tipo ? " " + tipo : "");
}

function abrirCodigos(origen) {
  construirCodigos();
  codigosUI.origen = origen || document.activeElement;
  codigosUI.abierto = true;
  $("codigos").hidden = false;
  $("codigo-entrada").value = "";
  mensajeCodigo("");
  $("codigo-entrada").focus();
}

function cerrarCodigos() {
  if (!codigosUI.abierto) return;
  codigosUI.abierto = false;
  $("codigos").hidden = true;
  if (codigosUI.origen && codigosUI.origen.focus) codigosUI.origen.focus();
}

async function canjearCodigo() {
  const escrito = $("codigo-entrada").value.trim();
  if (!escrito) return mensajeCodigo("Escribe un código.", "error");
  const boton = $("codigos-canjear");
  boton.disabled = true;
  try {
    const r = await api("/api/codigos", "POST", { codigo: escrito });
    try { ponerSaldo((await api("/api/jugador")).saldo); } catch (e) { /* el saldo se actualizará en la próxima acción */ }
    mensajeCodigo("¡Código " + escrito.toUpperCase() + " canjeado! +" + r.monto.toLocaleString("es") + " " + unidad(r.monto) + ".", "ok");
    $("codigo-entrada").value = "";
    sonar("monedas");
  } catch (e) {
    sonar("error");
    const sinRuta = /ruta|404|not found/i.test(e.message);
    mensajeCodigo(sinRuta
      ? "El servidor aún no tiene los códigos conectados (falta añadir la ruta en Servidor.java)."
      : e.message, "error");
  } finally {
    boton.disabled = false;
    $("codigo-entrada").focus();
  }
}

function construirCodigos() {
  if ($("codigos")) return;
  const fondo = el("div", "modal");
  fondo.id = "codigos";
  fondo.hidden = true;
  const caja = el("div", "modal-caja");
  caja.setAttribute("role", "dialog");
  caja.setAttribute("aria-modal", "true");
  caja.setAttribute("aria-labelledby", "codigos-titulo");
  const titulo = el("h2", null, "Introducir código");
  titulo.id = "codigos-titulo";
  const form = el("form", "codigos-form");
  form.noValidate = true;
  const entrada = el("input");
  entrada.id = "codigo-entrada";
  entrada.type = "text";
  entrada.maxLength = 40;
  entrada.autocomplete = "off";
  entrada.spellcheck = false;
  entrada.placeholder = "CÓDIGO";
  entrada.setAttribute("aria-label", "Código");
  const canjear = el("button", null, "Canjear");
  canjear.id = "codigos-canjear";
  canjear.type = "submit";
  form.append(entrada, canjear);
  const mensaje = el("p", "codigos-mensaje");
  mensaje.id = "codigos-mensaje";
  mensaje.setAttribute("role", "status");
  const cerrar = el("button", "secundario", "Cerrar");
  cerrar.type = "button";
  caja.append(titulo, el("p", "modal-texto", "Escribe un código promocional para recibir " + MONEDA + "."), form, mensaje, cerrar);
  fondo.appendChild(caja);
  document.body.appendChild(fondo);

  form.addEventListener("submit", (ev) => { ev.preventDefault(); canjearCodigo(); });
  cerrar.addEventListener("click", cerrarCodigos);
  fondo.addEventListener("click", (ev) => { if (ev.target === fondo) cerrarCodigos(); });
  document.addEventListener("keydown", (ev) => {
    if (!codigosUI.abierto) return;
    if (ev.key === "Escape") return cerrarCodigos();
    if (ev.key === "Tab") {                     // el foco se queda dentro de la ventana
      const orden = [entrada, canjear, cerrar].filter((x) => !x.disabled);
      const i = orden.indexOf(document.activeElement);
      const siguiente = orden[(i + (ev.shiftKey ? orden.length - 1 : 1)) % orden.length];
      ev.preventDefault();
      siguiente.focus();
    }
  });
}

function prepararCodigos() {
  construirCodigos();
  ["abrir-codigos", "codigos-barra"].forEach((id) => {
    const b = $(id);
    if (b) b.addEventListener("click", () => abrirCodigos(b));
  });
}

/* ---------- Tienda ---------- */
// Se compra con el saldo del servidor. Por ahora los artículos solo se guardan: aún no cambian el aspecto del juego.
const tiendaUI = { abierta: false, origen: null, articulos: [], saldo: 0, pendiente: null };

function iconoArticulo(id) {
  const s = svg("svg", { viewBox: "0 0 80 80", class: "icono-articulo", "aria-hidden": "true" });
  const defs = svg("defs", {});
  s.appendChild(defs);
  const degradado = (gid, a, b) => {
    const g = svg("linearGradient", { id: gid, x1: 0, y1: 0, x2: 1, y2: 1 });
    g.appendChild(svg("stop", { offset: "0", "stop-color": a }));
    g.appendChild(svg("stop", { offset: "1", "stop-color": b }));
    defs.appendChild(g);
    return "url(#" + gid + ")";
  };
  const add = (padre, etiqueta, atributos) => padre.appendChild(svg(etiqueta, atributos));

  if (id === "cartas_moradas") {                // dos cartas moradas con borde dorado
    const morado = degradado("ic-morado", "#9a5be0", "#3a1560");
    add(s, "rect", { x: 12, y: 16, width: 34, height: 50, rx: 5, fill: "#2a0f47", stroke: "#d9b45a", "stroke-width": 1.5, transform: "rotate(-14 29 41)" });
    const g = svg("g", { transform: "rotate(9 48 40)" });
    s.appendChild(g);
    add(g, "rect", { x: 30, y: 14, width: 36, height: 52, rx: 5, fill: morado, stroke: "#d9b45a", "stroke-width": 2 });
    const a = svg("text", { x: 35, y: 28, class: "ic-carta-letra" });
    a.textContent = "A";
    g.appendChild(a);
    const pica = svg("text", { x: 48, y: 52, "text-anchor": "middle", class: "ic-carta-palo" });
    pica.textContent = "♠";
    g.appendChild(pica);
  } else if (id === "dados_dorados") {          // dos dados dorados
    const oro = degradado("ic-oro", "#f8e4a8", "#a8832c");
    const atras = svg("g", { transform: "rotate(-12 28 48)" });
    s.appendChild(atras);
    add(atras, "rect", { x: 10, y: 30, width: 36, height: 36, rx: 8, fill: oro, stroke: "#7a5a14", "stroke-width": 1.5 });
    [[19, 39], [28, 48], [37, 57]].forEach(([cx, cy]) => add(atras, "circle", { cx, cy, r: 3.3, fill: "#3a2705" }));
    const delante = svg("g", { transform: "rotate(10 52 30)" });
    s.appendChild(delante);
    add(delante, "rect", { x: 34, y: 12, width: 36, height: 36, rx: 8, fill: oro, stroke: "#7a5a14", "stroke-width": 1.5 });
    [[42, 20], [62, 20], [52, 30], [42, 40], [62, 40]].forEach(([cx, cy]) => add(delante, "circle", { cx, cy, r: 3.3, fill: "#3a2705" }));
  } else if (id === "cohete_rojo") {             // un cohete rojo despegando
    const rojo = degradado("ic-rojo", "#ff7088", "#a3202f");
    const oro = degradado("ic-llama", "#f8e4a8", "#d9a030");
    const g = svg("g", { transform: "rotate(35 40 40)" });
    s.appendChild(g);
    add(g, "path", { d: "M35 63 Q40 82 45 63 Z", fill: oro });
    add(g, "path", { d: "M30 44 L15 63 L30 56 Z M50 44 L65 63 L50 56 Z", fill: "#7d1230", stroke: "#4a0c1e", "stroke-width": 1 });
    add(g, "rect", { x: 34, y: 58, width: 12, height: 6, rx: 1.5, fill: "#3a1560" });
    add(g, "path", { d: "M40 6 C54 20 56 42 50 58 L30 58 C24 42 26 20 40 6 Z", fill: rojo, stroke: "#6d1534", "stroke-width": 1.5 });
    add(g, "circle", { cx: 40, cy: 30, r: 6.5, fill: "#dfefff", stroke: "#f8f2e6", "stroke-width": 2 });
  } else {                                       // artículo sin icono propio: un regalo
    add(s, "rect", { x: 16, y: 32, width: 48, height: 34, rx: 4, fill: "#6a2fb0", stroke: "#d9b45a", "stroke-width": 2 });
    add(s, "rect", { x: 12, y: 24, width: 56, height: 12, rx: 3, fill: "#8a4fd1", stroke: "#d9b45a", "stroke-width": 2 });
    add(s, "rect", { x: 37, y: 24, width: 6, height: 42, fill: "#d9b45a" });
  }
  return s;
}

function mensajeTienda(texto, tipo) {
  const m = $("tienda-mensaje");
  m.textContent = texto;
  m.className = "codigos-mensaje" + (tipo ? " " + tipo : "");
}

function cancelarPendiente() {                  // vuelve «¿Confirmar?» a «Comprar»
  const p = tiendaUI.pendiente;
  if (!p) return;
  clearTimeout(p.reloj);
  p.boton.textContent = "Comprar";
  p.boton.classList.remove("confirmar");
  tiendaUI.pendiente = null;
}

// La compra pide confirmación: una primera pulsación y otra para confirmar (evita compras sin querer)
function pedirCompra(articulo, boton) {
  const p = tiendaUI.pendiente;
  if (p && p.id === articulo.id) {
    clearTimeout(p.reloj);
    tiendaUI.pendiente = null;
    return comprarArticulo(articulo, boton);
  }
  cancelarPendiente();
  boton.textContent = "¿Confirmar?";
  boton.classList.add("confirmar");
  tiendaUI.pendiente = { id: articulo.id, boton, reloj: setTimeout(cancelarPendiente, 3500) };
  mensajeTienda("Pulsa otra vez para confirmar la compra de «" + articulo.nombre + "».", "");
}

async function comprarArticulo(articulo, boton) {
  boton.disabled = true;
  try {
    const r = await api("/api/tienda/comprar", "POST", { articulo: articulo.id });
    tiendaUI.saldo = r.saldo;
    const guardado = tiendaUI.articulos.find((a) => a.id === articulo.id);
    if (guardado) guardado.comprado = true;
    ponerSaldo(r.saldo);
    dibujarTienda();
    mensajeTienda("¡Compraste «" + articulo.nombre + "»!", "ok");
    sonar("monedas");
  } catch (e) {
    boton.disabled = false;
    boton.textContent = "Comprar";
    boton.classList.remove("confirmar");
    sonar("error");
    mensajeTienda(e.message, "error");
  }
}

function tarjetaArticulo(a) {
  const t = el("div", "articulo" + (a.comprado ? " comprado" : ""));
  t.dataset.id = a.id;
  const icono = el("div", "articulo-icono");
  icono.appendChild(iconoArticulo(a.id));
  t.append(icono, el("span", "articulo-categoria", a.categoria), el("h3", "articulo-nombre", a.nombre), el("p", "articulo-desc", a.descripcion));
  const pie = el("div", "articulo-pie");
  pie.appendChild(el("span", "articulo-precio", a.precio.toLocaleString("es") + " " + unidad(a.precio)));
  const boton = el("button", a.comprado ? "comprado-btn" : null, a.comprado ? "Comprado ✓" : "Comprar");
  boton.type = "button";
  if (a.comprado) boton.disabled = true;
  else boton.addEventListener("click", () => pedirCompra(a, boton));
  pie.appendChild(boton);
  t.appendChild(pie);
  return t;
}

function dibujarTienda() {
  tiendaUI.pendiente = null;
  $("tienda-saldo").textContent = "Tu saldo: " + tiendaUI.saldo.toLocaleString("es") + " " + unidad(tiendaUI.saldo);
  $("tienda-lista").replaceChildren(...tiendaUI.articulos.map(tarjetaArticulo));
}

async function cargarTienda() {
  $("tienda-lista").replaceChildren(el("p", "tienda-cargando", "Cargando la tienda…"));
  try {
    const d = await api("/api/tienda");
    tiendaUI.articulos = d.articulos;
    tiendaUI.saldo = d.saldo;
    dibujarTienda();
  } catch (e) {
    $("tienda-lista").replaceChildren();
    mensajeTienda(/ruta|404|not found/i.test(e.message)
      ? "El servidor aún no tiene la tienda conectada (falta añadir la ruta en Servidor.java)."
      : e.message, "error");
  }
}

function abrirTienda(origen) {
  construirTienda();
  tiendaUI.origen = origen || document.activeElement;
  tiendaUI.abierta = true;
  $("tienda").hidden = false;
  mensajeTienda("");
  cargarTienda();
  $("tienda").querySelector(".secundario").focus();
}

function cerrarTienda() {
  if (!tiendaUI.abierta) return;
  cancelarPendiente();
  tiendaUI.abierta = false;
  $("tienda").hidden = true;
  if (tiendaUI.origen && tiendaUI.origen.focus) tiendaUI.origen.focus();
}

function construirTienda() {
  if ($("tienda")) return;
  const fondo = el("div", "modal");
  fondo.id = "tienda";
  fondo.hidden = true;
  const caja = el("div", "modal-caja modal-tienda");
  caja.setAttribute("role", "dialog");
  caja.setAttribute("aria-modal", "true");
  caja.setAttribute("aria-labelledby", "tienda-titulo");
  const cabecera = el("div", "tienda-cabecera");
  const titulo = el("h2", null, "Tienda");
  titulo.id = "tienda-titulo";
  const saldo = el("p", "tienda-saldo");
  saldo.id = "tienda-saldo";
  cabecera.append(titulo, saldo);
  const lista = el("div", "tienda-lista");
  lista.id = "tienda-lista";
  const mensaje = el("p", "codigos-mensaje");
  mensaje.id = "tienda-mensaje";
  mensaje.setAttribute("role", "status");
  const nota = el("p", "tienda-nota", "Por ahora los artículos solo se compran y se guardan: sus efectos en el juego llegarán más adelante.");
  const cerrar = el("button", "secundario", "Cerrar");
  cerrar.type = "button";
  caja.append(cabecera, lista, mensaje, nota, cerrar);
  fondo.appendChild(caja);
  document.body.appendChild(fondo);

  cerrar.addEventListener("click", cerrarTienda);
  fondo.addEventListener("click", (ev) => { if (ev.target === fondo) cerrarTienda(); });
  document.addEventListener("keydown", (ev) => {
    if (!tiendaUI.abierta) return;
    if (ev.key === "Escape") return cerrarTienda();
    if (ev.key === "Tab") {                     // el foco se queda dentro de la ventana
      const orden = [...caja.querySelectorAll("button:not([disabled])")];
      if (!orden.length) return;
      const i = orden.indexOf(document.activeElement);
      const siguiente = orden[(i + (ev.shiftKey ? orden.length - 1 : 1)) % orden.length];
      ev.preventDefault();
      siguiente.focus();
    }
  });
}

function prepararTienda() {
  ["abrir-tienda", "tienda-barra"].forEach((id) => {
    const b = $(id);
    if (b) b.addEventListener("click", () => abrirTienda(b));
  });
}

/* ---------- Pantallas: portada → lobby → mesa ---------- */
function salirDePantalla() {                    // corta animaciones y esperas pendientes al cambiar de pantalla
  detenerCrash();
  sesion.alSalir.splice(0).forEach((f) => f());
}

function irA(pantalla) {
  salirDePantalla();
  $("portada").hidden = pantalla !== "portada";
  $("barra").hidden = pantalla === "portada";
  $("principal").hidden = pantalla === "portada";
  $("lobby").hidden = pantalla !== "lobby";
  if ($("codigos-barra")) $("codigos-barra").hidden = pantalla !== "lobby";
  if ($("tienda-barra")) $("tienda-barra").hidden = pantalla !== "lobby";
  $("mesa").hidden = pantalla !== "mesa";
  mostrarError("");
  window.scrollTo(0, 0);
}

/* ---------- Estado de la pantalla ---------- */
async function dibujarRonda(r) {
  if (r.rondaId !== sesion.rondaId) {           // ronda nueva: todo se anima y tu apuesta queda sobre la mesa
    sesion.vistas = {};
    clearTimeout(sesion.temporizadorPila);
    mostrarPila(sesion.apuesta, "Apostado", "", "todo");
  }
  sesion.rondaId = r.rondaId;
  const e = r.estado;

  $("tablero").replaceChildren();
  $("acciones").replaceChildren();
  $("resultado").hidden = true;

  const espera = (RENDERIZADORES[sesion.juego.id] || renderGenerico)(e, $("tablero"));
  if (espera) await espera;                    // si el juego anima, esperamos antes de mostrar el resultado

  ponerSaldo(r.saldo);

  if (!SIN_BOTONES.has(sesion.juego.id)) {
    e.accionesDisponibles.forEach((nombre) => {
      const b = el("button", null, nombre.charAt(0).toUpperCase() + nombre.slice(1));
      b.dataset.accion = nombre;
      b.addEventListener("click", () => accionar(nombre));
      $("acciones").appendChild(b);
    });
  }
  if (PIE[sesion.juego.id]) PIE[sesion.juego.id](e, $("acciones"));

  const res = $("resultado");
  res.hidden = !(e.terminada && e.resultado);
  if (!res.hidden) {
    res.className = "resultado " + e.resultado.tipo.toLowerCase();
    res.textContent = e.resultado.mensaje + " · Pago: " + e.resultado.montoPago.toLocaleString("es") + " " + unidad(e.resultado.montoPago);
  }
  $("apuesta").hidden = !e.terminada || FORMULARIO_PROPIO.has(sesion.juego.id);   // la apuesta solo se muestra entre rondas
  if (e.terminada && e.resultado) efectoFinalPila(e.resultado);
}

function crearFichas(jugador) {
  const cont = $("fichas");
  cont.replaceChildren();
  SELECTOR_FICHAS.filter((v) => v <= jugador.apuestaMaxima).forEach((v) => {
    const b = crearFicha(v, "ficha", "button");
    b.type = "button";
    b.setAttribute("aria-label", "Añadir una ficha de " + v);
    b.addEventListener("click", () => agregarFicha(v));
    cont.appendChild(b);
  });
  const limpiar = el("button", "secundario limpiar", "Limpiar");
  limpiar.type = "button";
  limpiar.addEventListener("click", () => {
    clearTimeout(sesion.temporizadorPila);
    if (sumaFichas() > 0) sonar("fichas");
    sesion.fichas = {};
    refrescarApuesta();
  });
  cont.appendChild(limpiar);
}

function abrirJuego(juego, jugador) {
  sesion.juego = juego;
  sesion.jugador = jugador;
  sesion.rondaId = null;
  sesion.vistas = {};
  irA("mesa");
  if ($("crupier")) $("crupier").hidden = !CON_CRUPIER.has(juego.id);
  $("titulo").textContent = juego.nombre;
  $("tablero").replaceChildren();
  $("acciones").replaceChildren();
  $("resultado").hidden = true;
  $("apuesta").hidden = FORMULARIO_PROPIO.has(juego.id);
  $("monto").min = jugador.apuestaMinima;
  $("monto").max = jugador.apuestaMaxima;
  $("monto").value = "";
  crearFichas(jugador);
  clearTimeout(sesion.temporizadorPila);
  sesion.apuesta = 0;
  sesion.fichas = {};
  sesion.pilaPrevia = {};
  mostrarPila(0, FORMULARIO_PROPIO.has(juego.id) ? "Elige tu cartón" : "Tu apuesta");
  if (INICIOS_MESA[juego.id]) INICIOS_MESA[juego.id](null, $("tablero"));
  if (PIE[juego.id]) PIE[juego.id]({ terminada: true }, $("acciones"));
}

async function iniciar() {
  try {
    const jugador = await api("/api/jugador");
    const juegos = await api("/api/juegos");
    $("moneda").textContent = MONEDA;
    $("rol").textContent = jugador.ilimitado ? "ADMIN · " + MONEDA + " ilimitados" : "JUGADOR";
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
      b.addEventListener("click", () => { sonar("tic"); abrirJuego(j, jugador); });
      $("juegos").appendChild(b);
    });

    $("entrar").disabled = false;               // la portada solo deja entrar cuando el servidor respondió
    $("entrar").addEventListener("click", () => { sonar("entrar"); irA("lobby"); });
    $("inicio").addEventListener("click", () => irA("portada"));
    $("volver").addEventListener("click", () => irA("lobby"));
    construirBase();
    $("apuesta").noValidate = true;             // validamos nosotros, con mensajes en español
    $("monto").addEventListener("input", () => {   // si escribes el monto, la mesa lo reparte en fichas
      clearTimeout(sesion.temporizadorPila);
      sesion.fichas = fichasDeMonto(valorApuesta());
      mostrarPila(valorApuesta(), "Tu apuesta");
    });
    $("apuesta").addEventListener("submit", (ev) => {
      ev.preventDefault();
      const monto = Number($("monto").value);
      const j = sesion.jugador;
      if (!Number.isInteger(monto)) return mostrarError("La apuesta debe ser un número entero.");
      if (monto < j.apuestaMinima) return mostrarError("Apuesta mínima: " + j.apuestaMinima.toLocaleString("es") + ". Toca las fichas para apostar.");
      if (monto > j.apuestaMaxima) return mostrarError("Apuesta máxima: " + j.apuestaMaxima.toLocaleString("es") + ".");
      sesion.apuesta = monto;
      gesto("apostar");
      sonar("fichas");
      ejecutar(() => api("/api/rondas", "POST", { juego: sesion.juego.id, monto }));
    });
  } catch (e) {
    mostrarError(e.message);
  }
}

// Marca de versión (abajo a la derecha): sirve para comprobar que el navegador cargó este archivo.
// Cuando ya no la necesites, borra estas dos líneas.
const VERSION_FRONTEND = "v9 · tienda";
document.body.appendChild(el("p", "version", VERSION_FRONTEND));
prepararCodigos();
prepararTienda();
construirCrupier();
construirControlesSonido();

iniciar();
