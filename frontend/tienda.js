"use strict";
/*
  El almacén del tanuki: tres estantes, un tendero y un mostrador. Eliges algo del estante, lo pone
  sobre el mostrador y ahí se compra, se pone o se quita. Los precios y las compras son del servidor (/api/tienda).
*/
const tiendaUI = { abierta: false, origen: null, articulos: [], saldo: 0, elegido: null, ocupada: false, gesto: null };

/* ---------- dibujos de los artículos ---------- */
const TINTA = "#1d0f14";
const PINTURAS = {
  cartas_moradas: ["#9a5be0", "#3a1560", "#f7e3ab"], cartas_jade: ["#35b088", "#0c4a38", "#f3f7e0"], cartas_noche: ["#4a69c4", "#0d1536", "#e4eaff"],
  dados_dorados: ["#fbe9b4", "#b98a2c", "#3a2408"], dados_rubi: ["#ff8093", "#9c1230", "#fff3e0"],
  cohete_blanco: ["#ffffff", "#b9b0c6", "#c4203b", "#dcb55c"], cohete_rojo: ["#ff7088", "#a3202f", "#ffd98a", "#ffb52e"], cohete_dorado: ["#fff0bd", "#c08f2e", "#7b48c6", "#6fdcff"],
  cana_lacada: ["#c4203b", "#ffd0d8"], cana_jade: ["#2fa57c", "#d6ffe9"], cana_imperial: ["#f0c455", "#fff3c9"],
  fichas_sakura: ["#c4456f", "#ffd0de"], fichas_neon: ["#27204a", "#7df0ff"],
};

function iconoArticulo(id) {
  const s = svg("svg", { viewBox: "0 0 80 80", class: "icono-articulo ia-" + id, "aria-hidden": "true" });
  const poner = (padre, etiqueta, a) => padre.appendChild(svg(etiqueta, a));
  const tinta = { stroke: TINTA, "stroke-width": 2.6, "stroke-linejoin": "round" };
  const p = PINTURAS[id] || [];
  const degradado = (a, b) => {
    const gid = idUnico("ia"), defs = poner(s, "defs", {}), g = poner(defs, "linearGradient", { id: gid, x1: 0, y1: 0, x2: 1, y2: 1 });
    poner(g, "stop", { offset: "0", "stop-color": a });
    poner(g, "stop", { offset: "1", "stop-color": b });
    return "url(#" + gid + ")";
  };
  const letra = (padre, x, y, tam, texto, fill) => {
    const t = poner(padre, "text", { x, y, "text-anchor": "middle", style: "font:800 " + tam + "px var(--serif);fill:" + fill });
    t.textContent = texto;
  };
  const tipo = id.split("_")[0];

  if (tipo === "cartas") {
    const fondo = degradado(p[0], p[1]);
    const atras = poner(s, "g", { transform: "rotate(-15 29 41)" }), delante = poner(s, "g", { transform: "rotate(9 48 40)" });
    poner(atras, "rect", Object.assign({ x: 11, y: 15, width: 35, height: 52, rx: 5, fill: p[1] }, tinta));
    poner(atras, "circle", { cx: 28, cy: 41, r: 9, fill: "none", stroke: p[2], "stroke-width": 2 });
    poner(delante, "rect", Object.assign({ x: 29, y: 13, width: 37, height: 54, rx: 5, fill: fondo }, tinta));
    poner(delante, "rect", { x: 32.5, y: 16.5, width: 30, height: 47, rx: 3, fill: "none", stroke: p[2], "stroke-width": 1.2 });
    letra(delante, 39, 30, 13, "A", p[2]);
    letra(delante, 48, 54, 26, "♠", p[2]);
  } else if (tipo === "dados") {
    const cara = degradado(p[0], p[1]);
    const atras = poner(s, "g", { transform: "rotate(-13 28 48)" }), delante = poner(s, "g", { transform: "rotate(10 52 30)" });
    poner(atras, "rect", Object.assign({ x: 9, y: 30, width: 37, height: 37, rx: 8, fill: cara }, tinta));
    [[18, 39], [27.5, 48.5], [37, 58]].forEach(([cx, cy]) => poner(atras, "circle", { cx, cy, r: 3.6, fill: p[2] }));
    poner(delante, "rect", Object.assign({ x: 34, y: 11, width: 37, height: 37, rx: 8, fill: cara }, tinta));
    [[43, 20], [62, 20], [52.5, 29.5], [43, 39], [62, 39]].forEach(([cx, cy]) => poner(delante, "circle", { cx, cy, r: 3.6, fill: p[2] }));
  } else if (tipo === "cohete") {
    const g = poner(s, "g", { transform: "rotate(32 40 40)" });
    poner(g, "path", Object.assign({ d: "M33 62 Q40 84 47 62 Z", fill: p[3] }, tinta));
    poner(g, "path", Object.assign({ d: "M30 42 L14 63 L31 57 Z M50 42 L66 63 L49 57 Z", fill: p[2] }, tinta));
    poner(g, "path", Object.assign({ d: "M40 4 C55 20 57 42 50 60 H30 C23 42 25 20 40 4 Z", fill: degradado(p[0], p[1]) }, tinta));
    poner(g, "circle", Object.assign({ cx: 40, cy: 30, r: 7, fill: "#dfefff" }, tinta));
    poner(g, "path", { d: "M36.5 28 Q38 25 41 25.5", fill: "none", stroke: "#fff", "stroke-width": 2.4, "stroke-linecap": "round" });
  } else if (tipo === "guantes") {               // el mismo guante de la mesa, por parejas
    [["izq", 4, -10], ["der", 34, 10]].forEach(([lado, x, giro]) => {
      const g = poner(s, "g", { transform: "rotate(" + giro + " 40 40)" }), gu = crearGuante(lado);
      Object.entries({ x, y: 9, width: 43, height: 61 }).forEach(([k, v]) => gu.setAttribute(k, v));
      gu.setAttribute("class", "guante-icono");
      if (lado === "izq") { gu.setAttribute("x", -x - 43); g.setAttribute("transform", "rotate(" + giro + " 40 40) scale(-1 1)"); }
      g.appendChild(gu);
    });
  } else if (tipo === "fichas") {
    [[30, 50], [50, 32]].forEach(([cx, cy]) => {
      poner(s, "circle", Object.assign({ cx, cy: cy + 4, r: 23, fill: TINTA }, tinta));
      poner(s, "circle", Object.assign({ cx, cy, r: 23, fill: p[0] }, tinta));
      poner(s, "circle", { cx, cy, r: 18.5, fill: "none", stroke: p[1], "stroke-width": 7.5, "stroke-dasharray": "7.2 7.33" });
      if (id === "fichas_sakura") {
        for (let i = 0; i < 5; i++) poner(s, "ellipse", { cx, cy: cy - 6, rx: 3.7, ry: 5.6, fill: p[1], transform: "rotate(" + i * 72 + " " + cx + " " + cy + ")" });
        poner(s, "circle", { cx, cy, r: 2.2, fill: p[0] });
      } else poner(s, "path", { d: "M" + (cx + 2) + " " + (cy - 10) + "l-9 12h6l-2 9 9-12h-6z", fill: p[1] });
    });
  } else if (tipo === "cana") {
    poner(s, "path", { d: "M10 74L66 10", stroke: TINTA, "stroke-width": 9, "stroke-linecap": "round" });
    poner(s, "path", { d: "M10 74L66 10", stroke: p[0], "stroke-width": 4.4, "stroke-linecap": "round" });
    poner(s, "path", { d: "M9 75L24 58", stroke: TINTA, "stroke-width": 13, "stroke-linecap": "round" });
    poner(s, "path", { d: "M9 75L24 58", stroke: "#7a4526", "stroke-width": 8, "stroke-linecap": "round" });
    poner(s, "circle", Object.assign({ cx: 34, cy: 55, r: 8, fill: p[1] }, tinta));
    poner(s, "circle", { cx: 34, cy: 55, r: 2.6, fill: TINTA });
    poner(s, "path", { d: "M66 10Q74 28 62 44", fill: "none", stroke: p[1], "stroke-width": 2 });
    poner(s, "circle", Object.assign({ cx: 62, cy: 50, r: 7, fill: "#fff" }, tinta));
    poner(s, "path", { d: "M55 50a7 7 0 0 1 14 0z", fill: p[0], stroke: TINTA, "stroke-width": 1.6 });
    poner(s, "path", { d: "M62 58V68a4 4 0 0 1-8 0", fill: "none", stroke: TINTA, "stroke-width": 2.6, "stroke-linecap": "round" });
  } else if (id === "amuleto_gato") {
    poner(s, "path", Object.assign({ d: "M58 38 Q70 32 67 14 Q65 6 58 9 Q52 13 57 24 L52 36 Z", fill: "#fff6e4" }, tinta));            // la pata que llama
    poner(s, "path", Object.assign({ d: "M18 74 Q12 46 28 40 H52 Q68 48 62 74 Z", fill: "#fff6e4" }, tinta));
    poner(s, "path", Object.assign({ d: "M17 28 L15 8 L28 15 Q38 11 48 15 L58 8 L58 28 Q58 45 38 45 Q17 45 17 28 Z", fill: "#fff6e4" }, tinta));
    poner(s, "path", { d: "M19 13 L20 21 L26 17 Z M55 13 L54 21 L49 17 Z", fill: "#e2566f" });
    poner(s, "path", { d: "M24 28 Q28 23 32 28 M43 28 Q47 23 51 28 M33 35 Q38 40 38 34 Q38 40 43 35", fill: "none", stroke: TINTA, "stroke-width": 2.4, "stroke-linecap": "round" });
    poner(s, "path", { d: "M22 46 Q38 54 55 46", fill: "none", stroke: "#c4203b", "stroke-width": 6, "stroke-linecap": "round" });
    poner(s, "ellipse", Object.assign({ cx: 38, cy: 62, rx: 10, ry: 12, fill: "#f0c455" }, tinta));
    letra(s, 38, 67, 13, "福", TINTA);
  } else if (id === "amuleto_farol") {
    poner(s, "path", { d: "M40 2 V14", stroke: TINTA, "stroke-width": 3 });
    poner(s, "ellipse", Object.assign({ cx: 40, cy: 38, rx: 27, ry: 25, fill: degradado("#ff8a5c", "#b3192f") }, tinta));
    poner(s, "path", { d: "M16 28 Q40 35 64 28 M13 38 Q40 46 67 38 M16 48 Q40 56 64 48", fill: "none", stroke: "#7d1023", "stroke-width": 1.8 });
    poner(s, "path", Object.assign({ d: "M26 11 H54 V17 H26 Z M27 59 H53 V65 H27 Z", fill: "#3a2230" }, tinta));
    poner(s, "path", { d: "M40 65 V78 M35 67 V75 M45 67 V75", stroke: "#dcb55c", "stroke-width": 2.6, "stroke-linecap": "round" });
    letra(s, 40, 47, 23, "熱", "#fff0c4");
  } else if (id === "amuleto_llave") {
    const oro = degradado("#ffe9a8", "#b98a2c"), g = poner(s, "g", { transform: "rotate(38 40 40)" });
    poner(g, "path", Object.assign({ d: "M36 34 H44 V74 H56 V66 H51 V60 H56 V52 H44 Z", fill: oro }, tinta));
    [[40, 11], [30, 23], [50, 23]].forEach(([cx, cy]) => poner(g, "circle", Object.assign({ cx, cy, r: 9.5, fill: oro }, tinta)));
    poner(g, "circle", { cx: 40, cy: 20, r: 8, fill: "#e6bd55" });
    poner(g, "circle", Object.assign({ cx: 40, cy: 20, r: 4, fill: "#c4203b" }, tinta));
  } else {                                       // artículo sin dibujo propio: un regalo
    poner(s, "rect", Object.assign({ x: 14, y: 32, width: 52, height: 36, rx: 4, fill: "#6a2fb0" }, tinta));
    poner(s, "rect", Object.assign({ x: 10, y: 22, width: 60, height: 13, rx: 3, fill: "#8a4fd1" }, tinta));
    poner(s, "rect", { x: 36, y: 23, width: 8, height: 44, fill: "#d9b45a" });
  }
  return s;
}

/* ---------- lo que llevas puesto ---------- */
let coheteActual = "cohete_blanco";
function vestirArticulos(articulos) {            // se marca en <body>; los colores están en almacen.css
  articulos.forEach((a) => document.body.classList.toggle("lleva-" + a.id, !!a.puesto));
  const c = articulos.find((a) => a.puesto && a.id.startsWith("cohete_"));
  coheteActual = c ? c.id : "cohete_blanco";
  const arte = document.querySelector(".arte-crash .icono-articulo");
  if (arte) arte.replaceWith(iconoArticulo(coheteActual));
}

/* ---------- el tendero ---------- */
function dibujarTanuki() {
  const s = svg("svg", { viewBox: "0 0 320 330", class: "tanuki", "aria-hidden": "true" });
  const t = { stroke: TINTA, "stroke-width": 5, "stroke-linejoin": "round", "stroke-linecap": "round" };
  const grupo = (clase, padre) => (padre || s).appendChild(svg("g", { class: clase }));
  const en = (g, etiqueta, a, sinTinta) => g.appendChild(svg(etiqueta, sinTinta ? a : Object.assign({}, t, a)));

  const cola = grupo("tk-cola");
  en(cola, "path", { d: "M232 262 Q300 270 302 204 Q300 168 272 176 Q246 190 252 224 Z", fill: "#8a5630" });
  en(cola, "path", { d: "M300 194 Q280 206 256 196 M301 222 Q278 234 252 222", fill: "none", stroke: "#4a2a1c", "stroke-width": 12 }, false);

  const cuerpo = grupo("tk-cuerpo");
  en(cuerpo, "path", { d: "M66 330 Q48 222 118 196 H202 Q272 222 254 330 Z", fill: "#8a5630" });
  en(cuerpo, "path", { d: "M100 330 V236 Q160 214 220 236 V330 Z", fill: "#27457a" });                    // delantal
  en(cuerpo, "path", { d: "M104 238 L122 198 M216 238 L198 198", fill: "none", stroke: "#27457a", "stroke-width": 11 });
  en(cuerpo, "circle", { cx: 160, cy: 278, r: 26, fill: "#f3e4c0", "stroke-width": 4 });
  const kanji = cuerpo.appendChild(svg("text", { x: 160, y: 291, "text-anchor": "middle", style: "font:800 34px var(--serif);fill:#b83a32" }));
  kanji.textContent = "商";

  const cabeza = grupo("tk-cabeza");
  en(cabeza, "circle", { cx: 82, cy: 92, r: 24, fill: "#5e3822" });
  en(cabeza, "circle", { cx: 238, cy: 92, r: 24, fill: "#5e3822" });
  en(cabeza, "path", { d: "M160 58 Q256 60 256 138 Q256 214 160 214 Q64 214 64 138 Q64 60 160 58 Z", fill: "#a56a3c" });
  en(cabeza, "path", { d: "M72 142 Q82 106 128 112 Q152 122 144 156 Q124 184 92 176 Q72 166 72 142 Z M248 142 Q238 106 192 112 Q168 122 176 156 Q196 184 228 176 Q248 166 248 142 Z", fill: "#4a2a1c", stroke: "none" });
  en(cabeza, "path", { d: "M160 146 Q206 146 206 178 Q206 206 160 206 Q114 206 114 178 Q114 146 160 146 Z", fill: "#f3e4c0", "stroke-width": 4 });
  [[118, "i"], [202, "d"]].forEach(([x]) => {   // ojos de los años treinta: pupila con una porción de menos
    const o = grupo("tk-ojo", cabeza);
    en(o, "ellipse", { cx: x, cy: 134, rx: 19, ry: 24, fill: "#fffaf0", "stroke-width": 4 });
    en(o, "path", { d: "M" + (x + 4) + " 138 L" + (x + 17) + " 128 A13 17 0 1 0 " + (x + 17) + " 147 Z", fill: TINTA, stroke: "none" });
  });
  const feliz = grupo("tk-feliz", cabeza);
  en(feliz, "path", { d: "M98 142 Q118 112 138 142 M182 142 Q202 112 222 142", fill: "none", stroke: "#fffaf0", "stroke-width": 8 });
  en(cabeza, "path", { d: "M142 158 Q160 148 178 158 Q174 174 160 174 Q146 174 142 158 Z", fill: TINTA });
  en(cabeza, "path", { d: "M152 158 Q157 154 163 156", fill: "none", stroke: "#fff", "stroke-width": 4 });
  en(cabeza, "path", { d: "M160 174 V182 M160 182 Q148 194 134 186 M160 182 Q172 194 186 186", fill: "none", "stroke-width": 4 });
  const boca = grupo("tk-boca", cabeza);
  en(boca, "path", { d: "M140 184 Q160 194 180 184 Q178 206 160 206 Q142 206 140 184 Z", fill: "#6c1029", "stroke-width": 4 });
  en(boca, "path", { d: "M150 200 Q160 192 170 200 Q162 206 150 200 Z", fill: "#e2566f", stroke: "none" });
  const gorro = grupo("tk-sombrero", cabeza);
  en(gorro, "path", { d: "M36 84 Q120 58 160 4 Q200 58 284 84 Q160 116 36 84 Z", fill: "#d9a441" });
  en(gorro, "path", { d: "M160 8 V98 M160 8 Q132 64 92 88 M160 8 Q188 64 228 88 M96 68 Q160 86 224 68", fill: "none", stroke: "#8c611c", "stroke-width": 3 });
  en(gorro, "path", { d: "M164 8 Q186 -14 206 6 Q190 24 164 8 Z", fill: "#4f9a5a", "stroke-width": 4 });     // la hoja con la que hacen magia

  [["izq", 58, 1], ["der", 262, -1]].forEach(([lado, x, d]) => {   // brazos de manguera y guantes sobre el mostrador
    const b = grupo("tk-brazo tk-" + lado);
    const via = "M" + (x + d * 34) + " 232 Q" + (x - d * 34) + " 258 " + x + " 304";
    en(b, "path", { d: via, fill: "none", "stroke-width": 25 });
    en(b, "path", { d: via, fill: "none", stroke: "#5e3822", "stroke-width": 16 });
    en(b, "path", { d: "M" + (x - 25) + " 330 Q" + (x - 32) + " 298 " + (x - 10) + " 298 H" + (x + 10) + " Q" + (x + 32) + " 298 " + (x + 25) + " 330 Z", fill: "#fffaf0", "stroke-width": 4 });
    en(b, "path", { d: "M" + (x - 8) + " 316 V330 M" + (x + 8) + " 316 V330", "stroke-width": 3 });
  });
  return s;
}

const FRASES = {
  hola: ["Pasa, pasa. Todo está a la venta… menos el sombrero.", "¡Un cliente! Mira, toca y, sobre todo, compra.", "Hoy no hay rebajas. Mañana tampoco. ¿Qué te llevas?"],
  venta: ["¡Vendido! Te queda mejor que a mí.", "Un placer hacer negocios contigo.", "¡Trato hecho! No se aceptan devoluciones."],
};
const alAzar = (l) => l[Math.floor(Math.random() * l.length)];

function decir(texto, tipo) {                    // tipo: "", "ok" o "error"
  const g = $("tienda-mensaje");
  g.className = "alm-globo" + (tipo ? " " + tipo : "");
  g.querySelector("p").textContent = texto;
  clearTimeout(tiendaUI.gesto);
  const t = $("tienda").querySelector(".tanuki");
  t.setAttribute("class", "tanuki habla" + (tipo === "ok" ? " contento" : tipo === "error" ? " niega" : ""));
  tiendaUI.gesto = setTimeout(() => t.setAttribute("class", "tanuki"), tipo === "ok" ? 2200 : 1300);
}

/* ---------- estantes y mostrador ---------- */
const ESTANTES = [["Cartas", "Guantes"], ["Dados", "Cohete", "Fichas"], ["Caña", "Amuleto"]];
const cifra = (n) => n.toLocaleString("es", MILES);

function articuloDeEstante(a) {
  const b = el("button", "alm-articulo" + (a.comprado ? " comprado" : "") + (a.puesto ? " puesto" : "") + (!a.comprado && a.precio > tiendaUI.saldo ? " caro" : ""));
  b.type = "button";
  b.dataset.id = a.id;
  const elegido = a.id === tiendaUI.elegido;
  b.classList.toggle("elegido", elegido);
  b.setAttribute("aria-pressed", String(elegido));
  b.setAttribute("aria-label", a.nombre + ", " + (a.puesto ? "en uso" : a.comprado ? "ya es tuyo" : a.precio + " " + unidad(a.precio)));
  b.append(iconoArticulo(a.id), el("span", "alm-etiqueta", a.puesto ? "En uso" : a.comprado ? "Tuyo" : cifra(a.precio)));
  b.addEventListener("click", () => elegirArticulo(a.id));
  return b;
}

function dibujarTienda() {
  const foco = document.activeElement && document.activeElement.dataset.id;
  $("tienda-saldo").textContent = cifra(tiendaUI.saldo);
  const usados = new Set(ESTANTES.flat());
  $("tienda-lista").replaceChildren(...ESTANTES.map((categorias, i) => {
    const e = el("div", "alm-estante");
    e.setAttribute("role", "group");
    e.setAttribute("aria-label", "Estante " + (i + 1));
    // lo que tenga una categoría nueva cae en el último estante
    tiendaUI.articulos.filter((a) => categorias.includes(a.categoria) || (i === ESTANTES.length - 1 && !usados.has(a.categoria)))
      .forEach((a) => e.appendChild(articuloDeEstante(a)));
    return e;
  }));
  if (foco) { const b = $("tienda-lista").querySelector('[data-id="' + foco + '"]'); if (b) b.focus(); }
  dibujarMostrador();
}

function dibujarMostrador() {
  const a = tiendaUI.articulos.find((x) => x.id === tiendaUI.elegido), m = $("tienda-mostrador");
  if (!a) { m.replaceChildren(el("p", "alm-vacio", "Elige algo de los estantes.")); return; }
  const cojin = el("div", "alm-cojin");
  cojin.appendChild(iconoArticulo(a.id));
  const datos = el("div", "alm-datos");
  datos.append(el("strong", null, a.nombre), el("span", null, a.comprado ? (a.puesto ? "Lo llevas puesto" : "Ya es tuyo") : cifra(a.precio) + " " + unidad(a.precio)));
  const b = el("button", "alm-accion" + (a.comprado ? " secundario" : ""), a.comprado ? (a.puesto ? "Quitar" : "Usar") : "Comprar");
  b.type = "button";
  b.addEventListener("click", () => (a.comprado ? usarArticulo(a) : comprarArticulo(a)));
  m.replaceChildren(cojin, datos, b);
}

function elegirArticulo(id) {
  const a = tiendaUI.articulos.find((x) => x.id === id);
  if (!a) return;
  tiendaUI.elegido = id;
  dibujarTienda();
  $("tienda-mostrador").classList.remove("cae");
  void $("tienda-mostrador").offsetWidth;
  $("tienda-mostrador").classList.add("cae");
  sonar("ficha", { suave: true });
  decir(a.descripcion, "");
}

async function comprarArticulo(a) {
  if (tiendaUI.ocupada) return;
  if (a.precio > tiendaUI.saldo && !(sesion.jugadorBase && sesion.jugadorBase.ilimitado)) {
    sonar("error");
    return decir("Eso no alcanza. Te faltan " + cifra(a.precio - tiendaUI.saldo) + " " + unidad(a.precio - tiendaUI.saldo) + ".", "error");
  }
  tiendaUI.ocupada = true;
  try {
    const r = await api("/api/tienda/comprar", "POST", { articulo: a.id });
    ponerSaldo(r.saldo);
    const d = await api("/api/tienda");
    tiendaUI.articulos = d.articulos;
    tiendaUI.saldo = d.saldo;
    vestirArticulos(d.articulos);
    dibujarTienda();
    $("tienda-mostrador").querySelector("button").focus();
    const caja = $("tienda").querySelector(".alm-caja");
    caja.classList.remove("cobra");
    void caja.offsetWidth;
    caja.classList.add("cobra");
    sonar("registradora");
    decir(alAzar(FRASES.venta), "ok");
    Recompensas.refrescar();
    setTimeout(() => revisarLogros(true), 900);
  } catch (e) {
    sonar("error");
    decir(e.message, "error");
  } finally { tiendaUI.ocupada = false; }
}

async function usarArticulo(a) {
  try {
    const d = await api("/api/tienda/usar", "POST", { articulo: a.id, puesto: !a.puesto });
    tiendaUI.articulos = d.articulos;
    vestirArticulos(d.articulos);
    dibujarTienda();
    $("tienda-mostrador").querySelector("button").focus();
    sonar("carta");
    decir(a.puesto ? "Te lo guardo aquí. Sigue siendo tuyo." : "¡Mírate! Listo para la mesa.", a.puesto ? "" : "ok");
    Recompensas.refrescar();                     // los amuletos cambian el cofre, la fiebre y la experiencia
  } catch (e) { decir(e.message, "error"); }
}

/* ---------- entrar y salir ---------- */
async function abrirTienda(origen) {
  construirTienda();
  tiendaUI.origen = origen || document.activeElement;
  tiendaUI.abierta = true;
  tiendaUI.elegido = null;
  $("tienda").hidden = false;
  document.body.classList.add("en-almacen");
  sonar("puerta");
  decir(alAzar(FRASES.hola), "");
  $("tienda").querySelector(".alm-salir").focus();
  try {
    const d = await api("/api/tienda");
    tiendaUI.articulos = d.articulos;
    tiendaUI.saldo = d.saldo;
    dibujarTienda();
  } catch (e) { decir(e.message, "error"); }
}

function cerrarTienda() {
  if (!tiendaUI.abierta) return;
  tiendaUI.abierta = false;
  $("tienda").hidden = true;
  document.body.classList.remove("en-almacen");
  if (tiendaUI.origen && tiendaUI.origen.focus) tiendaUI.origen.focus();
}

function construirTienda() {
  if ($("tienda")) return;
  const fondo = el("div", "almacen");
  fondo.id = "tienda";
  fondo.hidden = true;
  fondo.setAttribute("role", "dialog");
  fondo.setAttribute("aria-modal", "true");
  fondo.setAttribute("aria-labelledby", "tienda-titulo");
  const escena = el("div", "alm-escena");
  const letrero = el("h2", "alm-letrero", "Almacén del tanuki");
  letrero.id = "tienda-titulo";

  const tendero = el("div", "alm-tendero");
  const globo = el("div", "alm-globo");
  globo.id = "tienda-mensaje";
  globo.setAttribute("role", "status");
  globo.appendChild(el("p"));
  tendero.append(globo, dibujarTanuki());

  const lista = el("div", "alm-estantes");
  lista.id = "tienda-lista";

  const barra = el("div", "alm-mostrador");
  const caja = el("div", "alm-caja");
  const visor = el("strong");
  visor.id = "tienda-saldo";
  caja.append(el("span", "alm-visor-texto", "Tus chelines"), visor);
  const encima = el("div", "alm-encima");
  encima.id = "tienda-mostrador";
  const salir = el("button", "secundario alm-salir", "Salir");
  salir.type = "button";
  salir.addEventListener("click", cerrarTienda);
  barra.append(caja, encima, salir);

  escena.append(letrero, el("i", "alm-farol uno"), el("i", "alm-farol dos"), tendero, lista, barra);
  fondo.appendChild(escena);
  document.body.appendChild(fondo);

  document.addEventListener("keydown", (ev) => {
    if (!tiendaUI.abierta) return;
    if (ev.key === "Escape") return cerrarTienda();
    const orden = [...escena.querySelectorAll("button:not([disabled])")];
    const i = orden.indexOf(document.activeElement);
    if (ev.key === "Tab") {                      // el foco se queda dentro del almacén
      ev.preventDefault();
      orden[(i + (ev.shiftKey ? orden.length - 1 : 1)) % orden.length].focus();
    } else if ((ev.key === "ArrowRight" || ev.key === "ArrowLeft") && document.activeElement.classList.contains("alm-articulo")) {
      const cosas = [...lista.querySelectorAll("button")], k = cosas.indexOf(document.activeElement);
      ev.preventDefault();
      cosas[(k + (ev.key === "ArrowRight" ? 1 : cosas.length - 1)) % cosas.length].focus();
    }
  });
}

function prepararTienda() {
  ["abrir-tienda", "tienda-barra"].forEach((id) => {
    const b = $(id);
    if (b) b.addEventListener("click", () => abrirTienda(b));
  });
}
