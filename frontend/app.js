"use strict";
/*
  Frontend del casino. Habla con el backend Java por la API:
    GET /api/jugador · GET /api/juegos · POST /api/rondas · POST /api/rondas/{id}/accion
  Para dibujar un juego nuevo: crea una función render(estado, contenedor) y añádela a RENDERIZADORES.
  Si necesita una animación, puede devolver una Promise: la pantalla espera a que termine
  antes de mostrar saldo, botones y resultado. Si no existe, se muestra el texto del juego.
*/

const $ = (id) => document.getElementById(id);
const sesion = { juego: null, jugador: null, rondaId: null, vistas: {}, alSalir: [] };   // vistas = lo ya dibujado (para animar solo lo nuevo)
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

function rutaAccion(rondaId) { return "/api/rondas/" + encodeURIComponent(rondaId) + "/accion"; }

// Envía una acción de la ronda actual (con el bloqueo y los errores de ejecutar).
function accionar(nombre) {
  return ejecutar(() => api(rutaAccion(sesion.rondaId), "POST", { accion: nombre, parametros: {} }));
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
      estado.textContent = "Despegue en " + (-t).toFixed(1) + " s";
      boton.textContent = "Retirar";
      boton.classList.add("inactivo");
    } else {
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
  const moneda = $("moneda").textContent;
  RASPA_NIVELES.forEach((n) => {
    const b = el("button", "boleto " + n.id);
    b.type = "button";
    b.appendChild(arteBoleto(n));
    b.appendChild(el("span", "boleto-nombre", n.nombre));
    b.appendChild(el("span", "boleto-precio", n.precio.toLocaleString("es") + " " + moneda));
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
    let listo = false, rascando = false, ultimo = null, movimientos = 0;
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
const SIN_BOTONES = new Set(["ruleta_europea", "crash"]);   // dibujan ellos mismos sus acciones
const FORMULARIO_PROPIO = new Set(["raspa"]);               // eligen el precio con su propio mostrador
const PIE = {                                                // contenido extra debajo del resultado
  raspa: (e, cont) => { if (e.terminada) cont.appendChild(mostradorRaspa()); },
};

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
    res.textContent = e.resultado.mensaje + " · Pago: " + e.resultado.montoPago.toLocaleString("es") + " " + $("moneda").textContent;
  }
  $("apuesta").hidden = !e.terminada || FORMULARIO_PROPIO.has(sesion.juego.id);   // la apuesta solo se muestra entre rondas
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
  sesion.jugador = jugador;
  sesion.rondaId = null;
  sesion.vistas = {};
  irA("mesa");
  $("titulo").textContent = juego.nombre;
  $("tablero").replaceChildren();
  $("acciones").replaceChildren();
  $("resultado").hidden = true;
  $("apuesta").hidden = FORMULARIO_PROPIO.has(juego.id);
  $("monto").min = jugador.apuestaMinima;
  $("monto").max = jugador.apuestaMaxima;
  if (!$("monto").value) $("monto").value = jugador.apuestaMinima;
  crearFichas(jugador);
  if (PIE[juego.id]) PIE[juego.id]({ terminada: true }, $("acciones"));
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