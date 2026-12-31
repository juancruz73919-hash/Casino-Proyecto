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
const MILES = { useGrouping: "always" };          // 1.000 y no 1000
function unidad(n) { return n === 1 ? MONEDA_SINGULAR : MONEDA; }

// El sonido es un extra: si no hay audio (o sonido.js no cargó), el juego sigue igual.
function sonar(nombre, opciones) {
  try { if (typeof Sonido !== "undefined") Sonido.tocar(nombre, opciones); } catch (e) { /* sin audio */ }
}
function motor(accion, multiplicador) {         // el ruido continuo del cohete
  try { if (typeof Sonido !== "undefined") Sonido.motor[accion](multiplicador); } catch (e) { /* sin audio */ }
}
const sesion = { juego: null, jugador: null, rondaId: null, vistas: {}, alSalir: [], turno: 0,
                 apuesta: 0, fichas: {}, pilaPrevia: {}, temporizadorPila: null,
                 historial: [], enVuelo: {}, ultima: null, montoVisto: 0, juegos: [] };   // vistas = lo ya dibujado (para animar solo lo nuevo)

// Animaciones. Por defecto se respeta lo que pide el sistema, pero el jugador manda: si elige algo
// con el botón de movimiento, se recuerda. Con reducir = true las ruletas y cartas van directo al final.
const sistemaReduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
let reducir = sistemaReduce;
let movimientoElegido = false;
try {
  const guardado = localStorage.getItem("casino.movimiento");
  if (guardado !== null) { movimientoElegido = true; reducir = guardado === "0"; }
} catch (e) { /* sin almacenamiento */ }
function aplicarMovimiento() { document.documentElement.classList.toggle("sin-movimiento", reducir); }
function elegirMovimiento(activo) {
  reducir = !activo;
  movimientoElegido = true;
  try { localStorage.setItem("casino.movimiento", activo ? "1" : "0"); } catch (e) { /* sin almacenamiento */ }
  aplicarMovimiento();
}
aplicarMovimiento();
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
  s.textContent = n.toLocaleString("es", MILES);
  $("moneda").textContent = unidad(n);
  if (saldoAnterior !== null && n !== saldoAnterior) {
    s.classList.remove("sube", "baja");
    void s.offsetWidth;                         // reinicia la animación
    s.classList.add(n > saldoAnterior ? "sube" : "baja");
  }
  saldoAnterior = n;
  actualizarApuesta();                          // qué fichas te alcanzan ahora
}

async function ejecutar(peticion) {            // envuelve cada llamada: bloquea, muestra errores
  mostrarError("");
  bloquear(true);
  try { await dibujarRonda(await peticion()); }
  catch (e) { mostrarError(e.message); }
  finally { bloquear(false); actualizarApuesta(); }
}

/* ---------- Mensaje dorado de premio ---------- */
let quitarPremio = null;

// Aparece al ganar. nivel 1: premio normal, 2: desde ×5, 3: desde ×25. No tapa los clics: se puede seguir jugando.
function mostrarPremio(pago, apostado) {
  if (quitarPremio) quitarPremio();
  const veces = apostado > 0 ? pago / apostado : 0;
  const nivel = veces >= 25 ? 3 : veces >= 5 ? 2 : 1;
  const capa = el("div", "recompensa nivel-" + nivel);
  capa.setAttribute("role", "status");
  capa.appendChild(el("div", "premio-rayos"));
  const placa = el("div", "premio-placa");
  if (nivel === 3) { const k = el("span", "premio-kanji", "大当り"); k.lang = "ja"; k.setAttribute("aria-hidden", "true"); placa.appendChild(k); }
  placa.appendChild(el("span", "premio-titulo", ["¡Ganaste!", "¡Gran premio!", "¡Premio mayor!"][nivel - 1]));
  const cifra = el("strong", "premio-cifra", "+" + pago.toLocaleString("es", MILES));
  placa.appendChild(cifra);
  const factor = veces.toLocaleString("es", { maximumFractionDigits: 2 });
  placa.appendChild(el("span", "premio-detalle", unidad(pago) + (veces > 0 ? ", ×" + factor + " tu apuesta" : "")));
  capa.appendChild(placa);
  document.body.appendChild(capa);

  const dur = [2600, 3600, 5200][nivel - 1];
  if (!reducir) {
    const inicio = performance.now(), subida = [600, 1100, 1900][nivel - 1];
    const contar = (t) => {
      const k = Math.min(1, Math.max(0, (t - inicio) / subida));
      cifra.textContent = "+" + Math.round(pago * (1 - Math.pow(1 - k, 3))).toLocaleString("es", MILES);
      if (k < 1 && capa.isConnected) requestAnimationFrame(contar);
    };
    requestAnimationFrame(contar);
    lloverMonedas(capa, [14, 34, 80][nivel - 1], dur);
  }
  let reloj = 0;
  const quitar = () => {
    clearTimeout(reloj);
    document.removeEventListener("pointerdown", quitar, true);
    if (quitarPremio === quitar) quitarPremio = null;
    capa.classList.add("fuera");
    setTimeout(() => capa.remove(), 350);
  };
  quitarPremio = quitar;
  reloj = setTimeout(quitar, dur);
  setTimeout(() => { if (quitarPremio === quitar) document.addEventListener("pointerdown", quitar, true); }, 400);
}

function lloverMonedas(capa, cuantas, dur) {    // koban: las monedas ovaladas de oro del Japón antiguo
  for (let i = 0; i < cuantas; i++) {
    const m = el("i", "koban");
    m.style.left = (Math.random() * 100).toFixed(1) + "%";
    m.style.setProperty("--t", (0.6 + Math.random() * 0.7).toFixed(2));
    capa.appendChild(m);
    const g = Math.random() * 360, caida = 1300 + Math.random() * 1200;
    m.animate([{ transform: "translateY(-12vh) rotate(" + g + "deg) rotateY(0deg) scale(var(--t))" },
               { transform: "translateY(112vh) rotate(" + (g + 200) + "deg) rotateY(1080deg) scale(var(--t))" }],
      { duration: caida, delay: Math.random() * Math.max(200, dur - 1900), easing: "cubic-bezier(.4, .1, .8, .8)", fill: "both" });
  }
}

/* ---------- Manos, fichas y pila de apuesta ---------- */
const DENOMINACIONES = [5000, 1000, 500, 100, 50, 10, 5, 1];    // para repartir un monto en fichas
const SELECTOR_FICHAS = [10, 50, 100, 500, 1000, 5000];           // fichas que puedes tocar para apostar
const PASO_FICHA = 8;                                        // píxeles que sobresale cada ficha dentro de una pila
const MAX_VISIBLES = 10;                                   // más fichas que esto se resumen con «×N»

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

function contarHasta(nodo, desde, hasta) {      // el número grande sube o baja rodando
  const poner = (n) => { nodo.textContent = n > 0 ? n.toLocaleString("es", MILES) + " " + unidad(n) : "—"; };
  if (reducir || desde === hasta || !hasta) return poner(hasta);
  poner(desde || 1);
  const inicio = performance.now();
  const paso = (t) => {
    const k = Math.min(1, Math.max(0, (t - inicio) / 320));
    poner(Math.round(desde + (hasta - desde) * (1 - Math.pow(1 - k, 3))));
    if (k < 1 && nodo.isConnected) requestAnimationFrame(paso);
  };
  requestAnimationFrame(paso);
}

// Dibuja las fichas sobre la mesa. animar: true = cae solo la ficha nueva;
// "todo" = caen las de cada montón; "vuelo" = las que vienen por el aire esperan ocultas a que aterricen.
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
    col.dataset.valor = String(valor);
    const volando = animar === "vuelo" ? Math.min(visibles, sesion.enVuelo[valor] || 0) : 0;
    col.style.height = (54 + (visibles - 1) * PASO_FICHA) + "px";
    for (let i = 0; i < visibles; i++) {
      const f = crearFicha(valor);
      f.style.bottom = (i * PASO_FICHA) + "px";
      f.style.marginLeft = ((i * 7 + valor) % 5 - 2) + "px";   // una pila de verdad nunca queda perfecta
      if (i >= visibles - volando) f.classList.add("en-vuelo");
      if (animar && animar !== "vuelo" && !reducir && i === visibles - 1 && cantidad > (base[valor] || 0)) f.classList.add("cae");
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
  const cifra = el("strong");
  placa.appendChild(cifra);
  fichas.classList.toggle("apretadas", Object.keys(nuevas).length > 3);
  pila.replaceChildren(fichas, placa);
  contarHasta(cifra, sesion.montoVisto, monto);
  sesion.montoVisto = monto;
  actualizarApuesta();
}

// Lo que pasa con las fichas al terminar la ronda: premio, devolución o la casa se las lleva
function efectoFinalPila(res) {
  if (sesion.vistas.finalPila === sesion.rondaId) return;   // si se dibuja dos veces la misma ronda, solo suena una
  sesion.vistas.finalPila = sesion.rondaId;
  setTimeout(() => { revisarLogros(true); Misiones.refrescar(true); }, 1200);   // tras el sonido del premio: ¿se desbloqueó algo?
  Recompensas.trasRonda(res, sesion.apuesta || 0);
  clearTimeout(sesion.temporizadorPila);
  const pago = res.montoPago, apostado = sesion.apuesta || 0;
  const razon = apostado > 0 ? pago / apostado : 1;
  if (pago > apostado) {                        // el crupier te paga: las fichas llegan volando
    mostrarPila(pago, "Premio", "gana", "todo");
    if (!reducir && $("pila")) $("pila").classList.add("llegando");
    gestoCrupier("pagar");
    const turno = sesion.turno;
    setTimeout(() => {                          // un respiro para que se vean las cartas antes del mensaje
      if (turno !== sesion.turno) return;
      mostrarPremio(pago, apostado);
      sonar("ganar", { intensidad: razon >= 25 ? 3 : razon >= 5 ? 2 : 1 });
    }, reducir ? 0 : 650);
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
  add("path", { d: "M18 130 L30 92 Q40 74 72 68 L128 68 Q160 74 170 92 L182 130 Z", class: "cr-kimono" });
  add("path", { d: "M80 66 L112 130 H94 L70 72 Z", class: "cr-cuello" });
  add("path", { d: "M120 66 L84 130 H66 L130 72 Z", class: "cr-cuello encima" });
  [[46, 104], [154, 104]].forEach(([x, y]) => { for (let i = 0; i < 5; i++) add("ellipse", { cx: x, cy: y - 4.4, rx: 2.6, ry: 4, class: "cr-oro", transform: "rotate(" + i * 72 + " " + x + " " + y + ")" }); });
  add("path", { d: "M70 40 Q66 4 100 2 Q134 4 130 40 L126 66 H74 Z", class: "cr-pelo" });
  add("path", { d: "M74 30 L70 0 L92 14 Z M126 30 L130 0 L108 14 Z", class: "cr-mascara" });        // orejas
  add("path", { d: "M76 22 L74 7 L86 15 Z M124 22 L126 7 L114 15 Z", class: "cr-rojo" });
  add("path", { d: "M72 28 Q82 12 100 12 Q118 12 128 28 Q130 46 114 56 Q106 68 100 69 Q94 68 86 56 Q70 46 72 28 Z", class: "cr-mascara" });
  add("path", { d: "M80 36 Q87 29 95 38 Q87 41 80 36 Z M120 36 Q113 29 105 38 Q113 41 120 36 Z", class: "cr-ojo" });
  add("path", { d: "M78 31 Q87 25 96 34 M122 31 Q113 25 104 34 M100 15 V25 M95 18 V24 M105 18 V24", class: "cr-pincel" });
  add("path", { d: "M75 45 L87 48 M77 50 L88 51 M125 45 L113 48 M123 50 L112 51", class: "cr-pincel" });
  add("path", { d: "M97 60 Q100 57 103 60 Q100 65 97 60 Z", class: "cr-ojo" });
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
  if (tipo === "movimiento") {                  // una rueda con estela
    s.appendChild(svg("path", { d: "M20 12 A8 8 0 1 1 12 4", class: "ic-linea" }));
    s.appendChild(svg("path", { d: "M12 4 L16 1.5 M12 4 L15.5 7.5", class: "ic-linea" }));
    s.appendChild(svg("circle", { cx: 12, cy: 12, r: 2.6, class: "ic-relleno" }));
  } else if (tipo === "efectos") {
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
   ["musica", "Música", e.musica, "activada", "desactivada"],
   ["movimiento", "Animaciones", !reducir, "activadas", "desactivadas"]].forEach(([clase, nombre, activo, si, no]) => {
    document.querySelectorAll(".sonido-btn." + clase).forEach((b) => {
      b.setAttribute("aria-pressed", String(activo));
      b.title = nombre + ": " + (activo ? si : no);
      b.setAttribute("aria-label", b.title);
    });
  });
}

function crearControlesSonido() {
  const caja = el("div", "sonido-controles");
  [["efectos", "alternarEfectos"], ["musica", "alternarMusica"], ["movimiento", null]].forEach(([clase, metodo]) => {
    const b = el("button", "sonido-btn " + clase);
    b.type = "button";
    b.appendChild(iconoSonido(clase));
    b.addEventListener("click", () => {
      if (metodo) Sonido[metodo]();
      else { elegirMovimiento(reducir); quitarAvisoMovimiento(); }
      actualizarControlesSonido();
    });
    caja.appendChild(b);
  });
  return caja;
}

// Si el equipo pide menos animaciones y el jugador no ha elegido nada, se le ofrece activarlas aquí
function quitarAvisoMovimiento() { const a = $("aviso-movimiento"); if (a) a.remove(); }
function avisarMovimiento() {
  if (!sistemaReduce || movimientoElegido || !$("portada")) return;
  const a = el("p", "aviso-movimiento", "Tu equipo tiene las animaciones apagadas, así que las ruletas no giran.");
  a.id = "aviso-movimiento";
  const b = el("button", "secundario", "Activarlas en el casino");
  b.type = "button";
  b.addEventListener("click", () => { elegirMovimiento(true); actualizarControlesSonido(); quitarAvisoMovimiento(); });
  a.appendChild(b);
  $("portada").querySelector(".portada-centro").appendChild(a);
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
    vestirDorso(o);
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
  for (let i = 0; i < 3; i++) { const c = el("i"); c.style.setProperty("--n", String(i)); vestirDorso(c); z.appendChild(c); }
  return z;
}

// e = null dibuja la mesa vacía (antes de apostar), con los huecos donde irán las cartas
function renderBlackjack(e, cont) {
  const d = e ? e.datos : { crupier: [], jugador: [] };
  const vc = e && e.terminada ? " · " + d.valorCrupier : "";
  const vj = e ? " · " + d.valorJugador : "";
  const mesa = el("div", "mesa-juego mesa-bj");
  mesa.appendChild(crearZapato());
  mesa.appendChild(arcoTexto("El crupier pide hasta 17", "arco-bj"));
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
  const palanca = el("button", "palanca");       // tirar de ella es lo mismo que el botón de jugar
  palanca.type = "button";
  palanca.setAttribute("aria-label", "Tirar de la palanca");
  palanca.append(el("i", "palanca-vara"), el("i", "palanca-bola"));
  palanca.addEventListener("click", jugar);
  maquina.appendChild(palanca);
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
  palanca.classList.add("baja");
  // El resultado real ya lo decidió el servidor: esto es solo la animación (Math.random es solo visual).
  return new Promise((resolver) => {
    const casi = final[0] === final[1];         // solo hay suspenso si de verdad salieron dos iguales
    nodos.forEach((n, i) => {
      const tension = casi && i === 2;
      const total = 16 + i * 7 + (tension ? 14 : 0);   // cuántos símbolos pasan antes de parar
      const tira = el("div", "tira");
      for (let k = 0; k <= total; k++) {        // de arriba abajo: el final queda arriba y la tira baja
        const s = el("span", "simbolo");
        ponerSimbolo(s, k === 0 ? final[i] : CLAVES_SLOT[Math.floor(Math.random() * CLAVES_SLOT.length)]);
        tira.appendChild(s);
      }
      n.replaceChildren(tira);
      const dur = (1100 + i * 550) * (Recompensas.enFiebre() ? 0.6 : 1) + (tension ? 2000 : 0);
      if (tension) setTimeout(() => { n.classList.add("tension"); sonar("tension"); }, Recompensas.enFiebre() ? 990 : 1650);
      tira.animate([{ transform: "translateY(-" + (100 * total / (total + 1)) + "%)", filter: "blur(2px)" }, { filter: "blur(1.5px)", offset: 0.6 }, { transform: "translateY(0)", filter: "blur(0)" }],
        { duration: dur, easing: "cubic-bezier(.25, .55, .35, 1.02)" });
      setTimeout(() => {
        ponerSimbolo(n, final[i]);
        n.classList.remove("tension");
        n.classList.add("para");
        sonar("parada");
        if (i === nodos.length - 1) { clearInterval(tictac); cerrar(); resolver(); }
      }, dur);
    });
    const tictac = setInterval(() => sonar("giro"), 90);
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

// En reposo la rueda da vueltas muy despacio. El ángulo sale del reloj, así que al redibujar la mesa
// la rueda sigue exactamente donde estaba.
function anguloReposo() { return reducir ? 0 : (performance.now() / 1000 * 7) % 360; }

function reposarRueda(rueda) {
  const a = anguloReposo();
  rueda.style.transform = "rotate(" + a + "deg)";
  if (!reducir) rueda.animate([{ transform: "rotate(" + a + "deg)" }, { transform: "rotate(" + (a + 360) + "deg)" }], { duration: 360 / 7 * 1000, iterations: Infinity });
}

const giroMs = () => (Recompensas.enFiebre() ? 2800 : 5600);   // en fiebre todo va más rápido

// Gira la rueda hasta dejar la casilla `indice` en el ángulo `parada` (0 = arriba, donde está el puntero).
// Devuelve una Promise que termina cuando la rueda frena, o null si no hay que animar.
function animarRueda(rueda, indice, total, clave, parada = 0) {
  const paso = 360 / total;
  const azar = reducir ? 0 : (Math.random() - 0.5) * paso * 0.6;    // solo visual: cae en cualquier punto de la casilla
  const inicio = anguloReposo();
  const falta = (((parada - indice * paso - inicio) % 360) + 360) % 360;
  const destino = inicio + 360 * 6 + falta + azar;
  const repetido = sesion.vistas[clave] === indice;
  sesion.vistas[clave] = indice;
  rueda.style.transform = "rotate(" + destino + "deg)";
  if (repetido || reducir) return null;
  sonar("rueda", { dur: giroMs() / 1000, ticks: 6 * total });
  rueda.animate([{ transform: "rotate(" + inicio + "deg)" }, { transform: "rotate(" + destino + "deg)" }],
    { duration: giroMs(), easing: "cubic-bezier(.16, .6, .2, 1)" });
  return new Promise((resolver) => setTimeout(resolver, giroMs() + 150));
}

// La bola de la ruleta europea: corre al revés que la rueda y cae hacia los números al frenar
function animarBola(orbita, bola, parada) {
  orbita.style.transform = "rotate(" + parada + "deg)";
  bola.classList.add("dentro");
  if (reducir) return;
  orbita.animate([{ transform: "rotate(" + (parada + 360 * 9) + "deg)" }, { transform: "rotate(" + parada + "deg)" }],
    { duration: giroMs(), easing: "cubic-bezier(.2, .55, .3, 1)" });
  bola.animate([{ top: "0.5%", offset: 0 }, { top: "0.5%", offset: 0.58 }, { top: "15%", offset: 0.68 }, { top: "9%", offset: 0.75 }, { top: "15%", offset: 0.82 }, { top: "12.5%", offset: 0.87 }, { top: "15%", offset: 0.92 }, { top: "15%", offset: 1 }], { duration: giroMs() });
}

function renderRuleta(e, cont) {
  const d = e.datos;
  const caja = el("div", "rueda");
  const rueda = crearRueda(d.casillas.map((c) => ({ etiqueta: c.etiqueta, clase: claseCasilla(c.porcentaje) })));
  caja.appendChild(rueda);
  caja.appendChild(el("div", "puntero"));
  cont.appendChild(caja);
  cont.appendChild(leyendaRueda(d.casillas));
  if (d.casilla === undefined) { reposarRueda(rueda); return null; }   // aún no se ha girado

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

  const caja = el("div", "rueda europea");
  const rueda = crearRueda(d.orden.map((n) => ({ etiqueta: String(n), clase: colorDe(n) })), true);
  const orbita = el("div", "bola-orbita");
  const bola = el("i", "bola");
  orbita.appendChild(bola);
  const centro = el("div", "rueda-marcador");
  caja.append(rueda, orbita, centro);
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
  if (!e.terminada) { orbita.hidden = true; reposarRueda(rueda); return null; }

  const marcar = () => {
    celdas["pleno_" + d.numero].classList.add("salio");
    centro.textContent = String(d.numero);
    centro.className = "rueda-marcador visible " + colorDe(d.numero);
  };
  if (sesion.vistas.paradaBola === undefined) sesion.vistas.paradaBola = Math.random() * 110 - 55;   // solo visual: dónde se detiene
  const espera = animarRueda(rueda, d.orden.indexOf(d.numero), d.orden.length, "ruletaEuropea", sesion.vistas.paradaBola);
  animarBola(orbita, bola, sesion.vistas.paradaBola);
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
    b.appendChild(el("span", "boleto-precio", n.precio.toLocaleString("es", MILES) + " " + unidad(n.precio)));
    b.appendChild(el("span", "boleto-texto", "Premio máximo ×" + n.max));
    const fuera = !!j && (n.precio < j.apuestaMinima || n.precio > j.apuestaMaxima);
    if (fuera) {
      b.classList.add("inactivo");
      b.appendChild(el("span", "boleto-aviso", "Sube de nivel para jugarlo"));
    }
    b.addEventListener("click", () => {
      if (!fuera) return comprarRaspa(n.precio);
      mostrarError("El cartón " + n.nombre + " cuesta " + n.precio + " y tu nivel permite apostar hasta " + j.apuestaMaxima + ".");
    });
    fila.appendChild(b);
  });
  caja.appendChild(fila);
  const gratis = Recompensas.botonRescate();   // sin chelines: el cartón gratuito
  if (gratis) caja.appendChild(gratis);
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
const DESCRIPCIONES = {
  blackjack: "Acércate a 21 sin pasarte y supera al crupier.",
  dados: "Dos dados contra la casa: gana el total más alto.",
  tragamonedas: "Tres carretes y un premio por cada trío.",
  ruleta: "Gira la rueda: dobles, triples y también tropiezos.",
  carreras: "Elige el color de tu caballo y mira la carrera.",
  ruleta_europea: "La clásica de 37 casillas: números, colores, docenas y más.",
  crash: "El multiplicador sube… retira antes de que el cohete explote.",
  raspa: "Raspa tú mismo y junta tres figuras iguales.",
};

// La ilustración de cada juego, hecha con sus propias piezas. Se usa en el lobby y en la mesa antes de apostar.
const ORDEN_EUROPEA = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
const ARTE = {
  blackjack: () => [carta({ valor: "AS", palo: "PICAS" }), carta({ valor: "K", palo: "CORAZONES" })],
  dados: () => [dado(5), dado(6)],
  tragamonedas: () => ["CEREZA", "SIETE", "CAMPANA"].map((s) => { const c = el("div", "carrete"); ponerSimbolo(c, s); return c; }),
  ruleta: () => [crearRueda(["×3", "−20%", "Igual", "−50%", "+25%", "−10%", "×2", "−100%", "Igual", "−10%", "+25%", "−20%"].map((t, i) =>
    ({ etiqueta: t, clase: ["gana", "pierde", "neutra", "pierde", "gana", "pierde", "gana", "todo", "neutra", "pierde", "gana", "pierde"][i] })))],
  ruleta_europea: () => [crearRueda(ORDEN_EUROPEA.map((n, i) => ({ etiqueta: String(n), clase: n === 0 ? "verde" : i % 2 ? "rojo" : "negro" })), true)],
  carreras: () => ["morado", "verde", "azul", "rojo"].map((c) => el("span", "caballo " + c, "♞\uFE0E")),
  crash: () => [iconoArticulo("cohete_rojo")],
  raspa: () => ["papel", "plata", "oro"].map((n) => { const b = el("div", "mini-carton " + n); b.appendChild(crearFigura({ papel: "TREBOL", plata: "ESTRELLA", oro: "CORONA" }[n])); return b; }),
};
function arteJuego(id) {
  const a = el("span", "arte arte-" + id);
  a.setAttribute("aria-hidden", "true");
  a.append(...(ARTE[id] ? ARTE[id]() : [el("span", "icono", "♦")]));
  a.querySelectorAll("[role]").forEach((x) => { x.removeAttribute("role"); x.removeAttribute("aria-label"); });
  return a;
}
function mesaEnEspera(juego) {                  // lo que se ve al abrir una mesa que aún no tiene ronda
  const caja = el("div", "en-espera");
  const arte = arteJuego(juego.id);
  caja.append(arte, el("p", null, DESCRIPCIONES[juego.id] || ""));
  $("tablero").appendChild(caja);
  if (/^ruleta/.test(juego.id)) reposarRueda(arte.querySelector(".rueda-giro"));
}

// Juegos con interfaz propia (el resto usa los botones y el formulario de apuesta genéricos)
const INICIOS_MESA = { blackjack: renderBlackjack, dados: renderDados,
                       tragamonedas: (e, cont) => renderTragamonedas({ datos: {} }, cont) };   // mesa vacía antes de apostar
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
    mensajeCodigo("¡Código " + escrito.toUpperCase() + " canjeado! +" + r.monto.toLocaleString("es", MILES) + " " + unidad(r.monto) + ".", "ok");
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

let idsSvg = 0;
function idUnico(base) { return base + "-" + (++idsSvg); }   // cada degradado necesita un id propio en toda la página

function iconoArticulo(id) {
  const s = svg("svg", { viewBox: "0 0 80 80", class: "icono-articulo", "aria-hidden": "true" });
  const defs = svg("defs", {});
  s.appendChild(defs);
  const degradado = (base, a, b) => {
    const gid = idUnico(base);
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
    if (guardado) guardado.comprado = guardado.puesto = true;
    vestirArticulos(tiendaUI.articulos);
    ponerSaldo(r.saldo);
    dibujarTienda();
    mensajeTienda("¡Compraste «" + articulo.nombre + "»! Ya está puesto.", "ok");
    sonar("monedas");
  } catch (e) {
    boton.disabled = false;
    boton.textContent = "Comprar";
    boton.classList.remove("confirmar");
    sonar("error");
    mensajeTienda(e.message, "error");
  }
}

// Lo que llevas puesto se marca en <body> y los colores salen de la hoja de estilos (apuestas.css)
function vestirArticulos(articulos) {
  articulos.forEach((a) => document.body.classList.toggle("lleva-" + a.id, !!a.puesto));
}

async function usarArticulo(a) {
  try {
    const d = await api("/api/tienda/usar", "POST", { articulo: a.id, puesto: !a.puesto });
    tiendaUI.articulos = d.articulos;
    vestirArticulos(d.articulos);
    dibujarTienda();
    sonar("carta");
    const b = document.querySelector('.articulo[data-id="' + a.id + '"] button');
    if (b) b.focus();
  } catch (e) { mensajeTienda(e.message, "error"); }
}

function tarjetaArticulo(a) {
  const t = el("div", "articulo" + (a.comprado ? " comprado" : ""));
  t.dataset.id = a.id;
  const icono = el("div", "articulo-icono");
  icono.appendChild(iconoArticulo(a.id));
  t.append(icono, el("span", "articulo-categoria", a.categoria), el("h3", "articulo-nombre", a.nombre), el("p", "articulo-desc", a.descripcion));
  const pie = el("div", "articulo-pie");
  pie.appendChild(el("span", "articulo-precio", a.precio.toLocaleString("es", MILES) + " " + unidad(a.precio)));
  const boton = el("button", a.comprado ? "secundario usar-btn" : null, a.comprado ? (a.puesto ? "Quitar" : "Usar") : "Comprar");
  boton.type = "button";
  if (a.comprado) {
    pie.firstChild.textContent = a.puesto ? "En uso ✓" : "Comprado ✓";
    boton.setAttribute("aria-label", boton.textContent + " " + a.nombre);
    boton.addEventListener("click", () => usarArticulo(a));
  } else boton.addEventListener("click", () => pedirCompra(a, boton));
  pie.appendChild(boton);
  t.appendChild(pie);
  return t;
}

function dibujarTienda() {
  tiendaUI.pendiente = null;
  $("tienda-saldo").textContent = "Tu saldo: " + tiendaUI.saldo.toLocaleString("es", MILES) + " " + unidad(tiendaUI.saldo);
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
  const nota = el("p", "tienda-nota", "Lo que compras se estrena al momento, y puedes quitarlo o ponerlo cuando quieras.");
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

/* ---------- Logros ---------- */
// El servidor cuenta lo que ganas en cada ronda y desbloquea los logros solo. Aquí solo se muestran:
// apagados mientras no se cumplen y iluminados cuando se consiguen.
const logrosUI = { abierto: false, origen: null, lista: [], conocidos: null, sinVer: 0 };

function iconoLogro(id) {
  const s = svg("svg", { viewBox: "0 0 80 80", class: "icono-logro", "aria-hidden": "true" });
  const defs = svg("defs", {});
  s.appendChild(defs);
  const degradado = (a, b) => {
    const gid = idUnico("lg");
    const g = svg("linearGradient", { id: gid, x1: 0, y1: 0, x2: 1, y2: 1 });
    g.appendChild(svg("stop", { offset: "0", "stop-color": a }));
    g.appendChild(svg("stop", { offset: "1", "stop-color": b }));
    defs.appendChild(g);
    return "url(#" + gid + ")";
  };
  const add = (padre, etiqueta, atributos) => padre.appendChild(svg(etiqueta, atributos));
  const oro = degradado("#f8e4a8", "#b08a30");

  if (id === "ganar_30k") {                     // una pila de monedas de oro
    [56, 43, 30].forEach((cy) => {
      add(s, "ellipse", { cx: 40, cy: cy + 8, rx: 24, ry: 8, fill: "#8a6a1c" });
      add(s, "rect", { x: 16, y: cy, width: 48, height: 8, fill: "#8a6a1c" });
      add(s, "ellipse", { cx: 40, cy, rx: 24, ry: 8, fill: oro, stroke: "#7a5a14", "stroke-width": 1.5 });
      add(s, "ellipse", { cx: 40, cy, rx: 15, ry: 4.5, fill: "none", stroke: "#9a7420", "stroke-width": 1 });
    });
    add(s, "polygon", { points: estrella(40, 13, 9, 3.5, 4), fill: "#fff3c9" });
  } else if (id === "ganar_50k") {              // una copa de campeón
    add(s, "path", { d: "M25 20 H14 C14 34 19 40 28 42", fill: "none", stroke: "#b08a30", "stroke-width": 4, "stroke-linecap": "round" });
    add(s, "path", { d: "M55 20 H66 C66 34 61 40 52 42", fill: "none", stroke: "#b08a30", "stroke-width": 4, "stroke-linecap": "round" });
    add(s, "path", { d: "M23 12 H57 V30 C57 43 49 50 40 50 C31 50 23 43 23 30 Z", fill: oro, stroke: "#7a5a14", "stroke-width": 1.5 });
    add(s, "rect", { x: 36.5, y: 50, width: 7, height: 11, fill: "#b08a30" });
    add(s, "rect", { x: 27, y: 61, width: 26, height: 7, rx: 2, fill: oro, stroke: "#7a5a14", "stroke-width": 1.5 });
    add(s, "polygon", { points: estrella(40, 30, 10, 4, 5), fill: "#fff3c9" });
  } else if (id === "dados_3") {                // dos dados con sus puntos
    const atras = svg("g", { transform: "rotate(-12 28 48)" });
    s.appendChild(atras);
    add(atras, "rect", { x: 10, y: 30, width: 36, height: 36, rx: 8, fill: "#f8f2e6", stroke: "#a99fc0", "stroke-width": 1.5 });
    [[19, 39], [28, 48], [37, 57]].forEach(([cx, cy]) => add(atras, "circle", { cx, cy, r: 3.3, fill: "#7d1230" }));
    const delante = svg("g", { transform: "rotate(10 52 30)" });
    s.appendChild(delante);
    add(delante, "rect", { x: 34, y: 12, width: 36, height: 36, rx: 8, fill: "#f8f2e6", stroke: "#a99fc0", "stroke-width": 1.5 });
    [[42, 20], [62, 20], [52, 30], [42, 40], [62, 40]].forEach(([cx, cy]) => add(delante, "circle", { cx, cy, r: 3.3, fill: "#7d1230" }));
  } else {                                       // logro sin icono propio: una estrella
    add(s, "polygon", { points: estrella(40, 42, 28, 11, 5), fill: oro, stroke: "#7a5a14", "stroke-width": 1.5 });
  }
  return s;
}

function actualizarInsignias() {                // el puntito rojo con los logros que aún no has visto
  ["abrir-logros", "logros-barra"].forEach((id) => {
    const b = $(id);
    if (!b) return;
    let i = b.querySelector(".insignia");
    if (!i) { i = el("span", "insignia"); b.appendChild(i); }
    i.hidden = logrosUI.sinVer === 0;
    i.textContent = String(logrosUI.sinVer);
  });
}

function anunciarLogro(l) {                     // el aviso dorado que aparece al desbloquear
  const aviso = el("div", "aviso-logro");
  aviso.setAttribute("role", "status");
  const icono = el("div", "aviso-icono");
  icono.appendChild(iconoLogro(l.id));
  const texto = el("div", "aviso-texto");
  texto.append(el("strong", null, "¡Logro desbloqueado!"), el("span", null, l.nombre));
  aviso.append(icono, texto);
  aviso.addEventListener("click", () => { aviso.remove(); abrirLogros($("logros-barra") || $("abrir-logros")); });
  document.body.appendChild(aviso);
  sonar("logro");
  setTimeout(() => aviso.remove(), 6500);
}

// Pregunta al servidor qué logros hay. Con avisar=true, anuncia los que se acaban de desbloquear.
async function revisarLogros(avisar) {
  try {
    const d = await api("/api/logros");
    const hechos = d.logros.filter((l) => l.desbloqueado);
    if (avisar && logrosUI.conocidos) {
      const nuevos = hechos.filter((l) => !logrosUI.conocidos.has(l.id));
      nuevos.forEach((l, i) => setTimeout(() => anunciarLogro(l), i * 2200));
      logrosUI.sinVer += nuevos.length;
      actualizarInsignias();
    }
    logrosUI.conocidos = new Set(hechos.map((l) => l.id));
    logrosUI.lista = d.logros;
    if (logrosUI.abierto) dibujarLogros();
  } catch (e) { /* si el servidor no tiene logros todavía, el juego sigue igual */ }
}

function tarjetaLogro(l) {
  const t = el("div", "logro" + (l.desbloqueado ? " conseguido" : ""));
  t.dataset.id = l.id;
  const icono = el("div", "logro-icono");
  icono.appendChild(iconoLogro(l.id));
  const cuerpo = el("div", "logro-cuerpo");
  cuerpo.appendChild(el("h3", "logro-nombre", l.nombre));
  cuerpo.appendChild(el("p", "logro-desc", l.descripcion));
  const porcentaje = Math.min(100, Math.round((100 * l.progreso) / l.objetivo));
  const barra = el("div", "logro-barra");
  barra.setAttribute("role", "progressbar");
  barra.setAttribute("aria-valuemin", "0");
  barra.setAttribute("aria-valuemax", String(l.objetivo));
  barra.setAttribute("aria-valuenow", String(l.progreso));
  barra.setAttribute("aria-label", l.nombre);
  const relleno = el("span", "logro-relleno");
  relleno.style.width = porcentaje + "%";
  barra.appendChild(relleno);
  cuerpo.appendChild(barra);
  cuerpo.appendChild(el("p", "logro-progreso", l.progreso.toLocaleString("es", MILES) + " / " + l.objetivo.toLocaleString("es", MILES) + " " + l.unidad));
  t.append(icono, cuerpo);
  if (l.desbloqueado) t.appendChild(el("span", "logro-sello", "¡Conseguido!"));
  return t;
}

function dibujarLogros() {
  const hechos = logrosUI.lista.filter((l) => l.desbloqueado).length;
  $("logros-resumen").textContent = "Conseguidos: " + hechos + " de " + logrosUI.lista.length;
  $("logros-lista").replaceChildren(...logrosUI.lista.map(tarjetaLogro));
}

async function cargarLogros() {
  $("logros-lista").replaceChildren(el("p", "tienda-cargando", "Cargando los logros…"));
  try {
    const d = await api("/api/logros");
    logrosUI.lista = d.logros;
    logrosUI.conocidos = new Set(d.logros.filter((l) => l.desbloqueado).map((l) => l.id));
    dibujarLogros();
  } catch (e) {
    $("logros-lista").replaceChildren();
    $("logros-resumen").textContent = "";
    $("logros-mensaje").textContent = /ruta|404|not found/i.test(e.message)
      ? "El servidor aún no tiene los logros conectados (falta añadir la ruta en Servidor.java)."
      : e.message;
  }
}

function abrirLogros(origen) {
  construirLogros();
  logrosUI.origen = origen || document.activeElement;
  logrosUI.abierto = true;
  logrosUI.sinVer = 0;
  actualizarInsignias();
  $("logros").hidden = false;
  $("logros-mensaje").textContent = "";
  cargarLogros();
  $("logros").querySelector(".secundario").focus();
}

function cerrarLogros() {
  if (!logrosUI.abierto) return;
  logrosUI.abierto = false;
  $("logros").hidden = true;
  if (logrosUI.origen && logrosUI.origen.focus) logrosUI.origen.focus();
}

function construirLogros() {
  if ($("logros")) return;
  const fondo = el("div", "modal");
  fondo.id = "logros";
  fondo.hidden = true;
  const caja = el("div", "modal-caja modal-logros");
  caja.setAttribute("role", "dialog");
  caja.setAttribute("aria-modal", "true");
  caja.setAttribute("aria-labelledby", "logros-titulo");
  const cabecera = el("div", "tienda-cabecera");
  const titulo = el("h2", null, "Logros");
  titulo.id = "logros-titulo";
  const resumen = el("p", "tienda-saldo");
  resumen.id = "logros-resumen";
  cabecera.append(titulo, resumen);
  const lista = el("div", "logros-lista");
  lista.id = "logros-lista";
  const mensaje = el("p", "codigos-mensaje");
  mensaje.id = "logros-mensaje";
  mensaje.setAttribute("role", "status");
  const cerrar = el("button", "secundario", "Cerrar");
  cerrar.type = "button";
  caja.append(cabecera, lista, mensaje, cerrar);
  fondo.appendChild(caja);
  document.body.appendChild(fondo);

  cerrar.addEventListener("click", cerrarLogros);
  fondo.addEventListener("click", (ev) => { if (ev.target === fondo) cerrarLogros(); });
  document.addEventListener("keydown", (ev) => {
    if (!logrosUI.abierto) return;
    if (ev.key === "Escape") cerrarLogros();
    if (ev.key === "Tab") { ev.preventDefault(); cerrar.focus(); }      // solo hay un botón: el foco se queda en él
  });
}

function prepararLogros() {
  ["abrir-logros", "logros-barra"].forEach((id) => {
    const b = $(id);
    if (b) b.addEventListener("click", () => abrirLogros(b));
  });
  actualizarInsignias();
}

/* ---------- Pantallas: portada → lobby → mesa ---------- */
function salirDePantalla() {                    // corta animaciones y esperas pendientes al cambiar de pantalla
  sesion.turno++;
  detenerCrash();
  if (quitarPremio) quitarPremio();
  sesion.alSalir.splice(0).forEach((f) => f());
}

function irA(pantalla) {
  salirDePantalla();
  Recompensas.ocultarDoble();
  $("hud").hidden = pantalla !== "lobby" && pantalla !== "mesa";
  if (!$("hud").hidden) Recompensas.refrescar();
  if (pantalla === "portada") Partidas.refrescar();
  $("portada").hidden = pantalla !== "portada";
  $("barra").hidden = pantalla === "portada";
  $("principal").hidden = pantalla === "portada";
  $("lobby").hidden = pantalla !== "lobby";
  $("gacha").hidden = pantalla !== "gacha";
  ["codigos-barra", "tienda-barra", "logros-barra", "gacha-barra"].forEach((id) => { if ($(id)) $(id).hidden = pantalla === "mesa"; });
  if ($("gacha-barra")) $("gacha-barra").textContent = pantalla === "gacha" ? "Mesas" : "Gacha";
  $("mesa").hidden = pantalla !== "mesa";
  mostrarError("");
  window.scrollTo(0, 0);
}

/* ---------- Estado de la pantalla ---------- */
async function dibujarRonda(r) {
  if (r.rondaId !== sesion.rondaId) {           // ronda nueva: todo se anima y tu apuesta queda sobre la mesa
    sesion.vistas = {};
    clearTimeout(sesion.temporizadorPila);
    mostrarPila(sesion.apuesta, "Apostado", "", true);
  }
  sesion.rondaId = r.rondaId;
  const e = r.estado;
  Recompensas.ocultarDoble();

  $("tablero").replaceChildren();
  $("acciones").replaceChildren();
  $("resultado").hidden = true;

  const espera = (RENDERIZADORES[sesion.juego.id] || renderGenerico)(e, $("tablero"));
  const turno = sesion.turno;
  if (espera) await espera;                    // si el juego anima, esperamos antes de mostrar el resultado
  if (turno !== sesion.turno) {                // te fuiste a otra pantalla mientras giraba: solo se actualiza lo tuyo
    ponerSaldo(r.saldo);
    if (e.terminada) { revisarLogros(true); Recompensas.refrescar(); Misiones.refrescar(true); }
    return;
  }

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
    res.textContent = e.resultado.mensaje + " · Pago: " + e.resultado.montoPago.toLocaleString("es", MILES) + " " + unidad(e.resultado.montoPago);
  }
  $("apuesta").hidden = !e.terminada || FORMULARIO_PROPIO.has(sesion.juego.id);   // la apuesta solo se muestra entre rondas
  if (e.terminada && e.resultado) efectoFinalPila(e.resultado);
  asomar(!res.hidden ? res : $("acciones").childElementCount ? $("acciones") : $("tablero"), true);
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
  clearTimeout(sesion.temporizadorPila);
  sesion.apuesta = 0;
  sesion.fichas = {};
  sesion.pilaPrevia = {};
  sesion.historial = [];
  sesion.enVuelo = {};
  sesion.montoVisto = 0;
  vestirBotonJugar(juego);
  crearFichas();
  mostrarPila(0, FORMULARIO_PROPIO.has(juego.id) ? "Elige tu cartón" : "Tu apuesta");
  if (INICIOS_MESA[juego.id]) INICIOS_MESA[juego.id](null, $("tablero"));
  else if (!FORMULARIO_PROPIO.has(juego.id)) mesaEnEspera(juego);
  if (PIE[juego.id]) PIE[juego.id]({ terminada: true }, $("acciones"));
  if (!FORMULARIO_PROPIO.has(juego.id)) asomar($("pila"));   // la mesa y las fichas, a la vista desde el principio
}

async function iniciar() {
  try {
    const jugador = await api("/api/jugador");
    const juegos = await api("/api/juegos");
    $("moneda").textContent = MONEDA;
    $("rol").textContent = jugador.ilimitado ? "Admin: " + MONEDA + " ilimitados" : "";
    $("rol").hidden = !jugador.ilimitado;
    ponerSaldo(jugador.saldo);

    sesion.juegos = juegos;
    juegos.forEach((j) => {
      const b = el("button", "tarjeta");
      b.type = "button";
      b.appendChild(arteJuego(j.id));
      b.appendChild(el("span", "nombre", j.nombre));
      b.appendChild(el("span", "descripcion", DESCRIPCIONES[j.id] || "Prueba tu suerte en esta mesa."));
      b.addEventListener("click", () => { sonar("tic"); abrirJuego(j, jugador); });
      $("juegos").appendChild(b);
    });

    prepararApuesta();
    Misiones.refrescar(false);
    api("/api/tienda").then((d) => vestirArticulos(d.articulos)).catch(() => {});   // lo comprado que llevas puesto
    await Recompensas.iniciar(jugador);        // nivel, límite de apuesta, cofre y bote
    $("abrir-partidas").addEventListener("click", Partidas.abrir);
    Partidas.refrescar();
    prepararGacha();
    revisarLogros(false);                       // lee los logros ya conseguidos, sin avisar
    $("entrar").disabled = false;               // la portada solo deja entrar cuando el servidor respondió
    $("entrar").addEventListener("click", () => { sonar("entrar"); irA("lobby"); });
    $("inicio").addEventListener("click", () => irA("portada"));
    $("volver").addEventListener("click", () => irA("lobby"));
    construirBase();
  } catch (e) {
    mostrarError(e.message);
  }
}

// Marca de versión (abajo a la derecha): sirve para comprobar que el navegador cargó este archivo.
// Cuando ya no la necesites, borra estas dos líneas.
const VERSION_FRONTEND = "v14 · mesa de apuestas y misiones";
document.body.appendChild(el("p", "version", VERSION_FRONTEND));
prepararCodigos();
prepararTienda();
prepararLogros();
construirCrupier();
construirControlesSonido();
avisarMovimiento();

iniciar();
