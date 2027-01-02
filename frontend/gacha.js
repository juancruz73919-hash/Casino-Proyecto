"use strict";
/*
  La sala del gacha: cartel, tiradas, revelado y álbum. El servidor (GachaService.java) decide qué sale;
  aquí solo se muestra. Usa $, el, svg, api, sonar, ponerSaldo, irA... de app.js y los dibujos de hanafuda.js.
    GET /api/gacha · POST /api/gacha/tirar · POST /api/gacha/equipar · POST /api/gacha/mano
*/
const LUCES = ["grulla", "telon", "luna", "viajero", "fenix"];   // las cinco cartas SSR
const SERIES_ALBUM = { hanafuda: "Baraja hanafuda", espiritus: "Los espíritus", casino: "Noche de casino", jefes: "Jefes vencidos" };
const gachaUI = { serie: "hanafuda", datos: null, ocupado: false, foco: null };

function chelines(n) { return n.toLocaleString("es", MILES) + " " + unidad(n); }

/* ---------- La carta: cara, dorso y marco según su rareza ---------- */
function cartaHanafuda(id, rareza) {
  const c = el("div", "hf " + rareza.toLowerCase());
  c.appendChild(dibujarHanafuda(id));
  if (rareza !== "R") c.appendChild(el("i", "hf-lamina"));   // el brillo metálico de las épicas y especiales
  c.appendChild(el("i", "hf-reflejo"));
  return c;
}

function dorsoHanafuda() {                      // el reverso: laca roja con un crisantemo dorado
  const d = el("div", "hf-dorso");
  const s = svg("svg", { viewBox: "0 0 60 60", "aria-hidden": "true" });
  for (let i = 0; i < 16; i++) s.appendChild(svg("ellipse", { cx: 30, cy: 13, rx: 3.6, ry: 10, transform: "rotate(" + i * 22.5 + " 30 30)" }));
  s.appendChild(svg("circle", { cx: 30, cy: 30, r: 6.5 }));
  d.appendChild(s);
  return d;
}

function vestirDorso(nodo) {                    // pone la carta elegida como dorso de la baraja del blackjack
  const id = gachaUI.datos && gachaUI.datos.equipada;
  if (!id) return;
  nodo.classList.add("con-hanafuda");
  nodo.appendChild(dibujarHanafuda(id));
}

function abanico(ids) {
  return ids.map((id, i) => {
    const c = cartaHanafuda(id, "SSR");
    c.style.setProperty("--i", String(i - (ids.length - 1) / 2));
    return c;
  });
}

/* ---------- La sala ---------- */
function construirGacha() {
  const sala = $("gacha");
  const d = gachaUI.datos;
  sala.replaceChildren();

  const cartel = el("div", "gacha-cartel");
  const arte = el("div", "gacha-abanico");
  arte.setAttribute("aria-hidden", "true");
  arte.append(...abanico(LUCES));
  const texto = el("div", "gacha-texto");
  texto.append(el("h2", null, "Las cinco luces"),
    el("p", null, "Grulla, telón, luna, lluvia y fénix: las cinco cartas más valiosas de la baraja hanafuda. Reúnelas y úsalas como dorso en el blackjack."));
  const botones = el("div", "gacha-botones");
  [[1, "Una carta", d.precioUna], [10, "Diez cartas", d.precioDiez]].forEach(([veces, nombre, precio]) => {
    const b = el("button", "gacha-tirar" + (veces === 10 ? " diez" : ""));
    b.type = "button";
    b.id = "gacha-tirar-" + veces;
    b.append(el("span", null, nombre), el("small", null, chelines(precio)));
    b.addEventListener("click", () => tirarGacha(veces));
    botones.appendChild(b);
  });
  const mensaje = el("p", "gacha-mensaje");
  mensaje.id = "gacha-mensaje";
  mensaje.setAttribute("role", "status");
  const garantia = el("div", "gacha-piedad");
  garantia.id = "gacha-garantia";
  texto.append(botones, mensaje, garantia);
  cartel.append(texto, arte);

  const reglas = el("p", "gacha-reglas");
  reglas.id = "gacha-reglas";

  const album = el("div", "album");
  album.id = "album";
  sala.append(cartel, reglas, album);
  refrescarGacha();
}

function textoReglas() {
  const p = gachaUI.datos.probabilidades;
  return "Hay " + gachaUI.datos.cartas.filter((c) => c.serie !== "jefes").length + " cartas. Probabilidades: SSR " + p.SSR + " %, SR " + p.SR + " %, R " + p.R + " %. Si una carta se repite, recuperas parte de lo pagado. Las cinco cartas de jefe no salen aquí: se ganan en la carrera de jefes.";
}

// Piedad: cuánto falta, como mucho, para una épica (SR) y para una especial (SSR) aseguradas
const NOMBRES_RAREZA = { SR: "épica", SSR: "especial" };
function medidoresPiedad(piedad, que = "Carta") {
  return ["SR", "SSR"].map((r) => {
    const { cada, faltan } = piedad[r], lleva = cada - faltan;
    const m = el("div", "piedad " + r.toLowerCase() + (faltan === 1 ? " lista" : ""));
    const texto = el("span", "piedad-texto");
    texto.append(el("strong", null, que + " " + (que === "Cofre" ? { SR: "épico", SSR: "especial" } : NOMBRES_RAREZA)[r] + " (" + r + ")"),
      el("span", null, que === "Cofre" ? (faltan === 1 ? "¡Seguro en el próximo!" : "seguro en " + faltan) : faltan === 1 ? "¡Asegurada en la próxima!" : "asegurada en " + faltan));
    const b = el("div", "piedad-barra");
    b.setAttribute("role", "progressbar");
    b.setAttribute("aria-valuemin", "0");
    b.setAttribute("aria-valuemax", String(cada));
    b.setAttribute("aria-valuenow", String(lleva));
    b.setAttribute("aria-label", "Piedad de " + que.toLowerCase() + " " + r);
    b.style.setProperty("--partes", String(cada));
    const i = el("i");
    i.style.width = (100 * lleva) / cada + "%";
    b.appendChild(i);
    m.append(texto, b);
    return m;
  });
}

function refrescarGacha() {
  const d = gachaUI.datos;
  $("gacha-garantia").replaceChildren(...medidoresPiedad(d.piedad));
  const tengo = d.cartas.filter((c) => c.cantidad > 0).length;
  const cabecera = el("div", "album-cabecera");
  cabecera.append(el("h2", null, "Tu álbum"), el("p", null, tengo === d.cartas.length ? "¡Completo! " + tengo + " cartas" : tengo + " de " + d.cartas.length + " cartas"));
  const rejilla = el("div", "album-rejilla");
  d.cartas.filter((c) => c.serie === gachaUI.serie).forEach((c) => rejilla.appendChild(fichaAlbum(c)));
  const series = el("div", "album-series");
  Object.entries(SERIES_ALBUM).forEach(([id, nombre]) => {
    const suyas = d.cartas.filter((c) => c.serie === id);
    const b = el("button", null, nombre + ": " + suyas.filter((c) => c.cantidad > 0).length + " de " + suyas.length);
    b.type = "button";
    b.dataset.serie = id;
    b.setAttribute("aria-pressed", String(id === gachaUI.serie));
    b.addEventListener("click", () => {
      gachaUI.serie = id;
      sonar("tic");
      refrescarGacha();
      document.querySelector('.album-series [data-serie="' + id + '"]').focus({ preventScroll: true });
    });
    series.appendChild(b);
  });
  $("album").replaceChildren(panelMano(), cabecera, series, rejilla);
  $("gacha-reglas").textContent = textoReglas();
}

/* ---------- Tu mano: las tres cartas que dan su bono ---------- */
function panelMano() {
  const d = gachaUI.datos, caja = el("section", "tu-mano"), texto = el("div"), huecos = el("div", "tu-mano-huecos");
  const puestas = d.mano.map((id) => d.cartas.find((c) => c.id === id));
  texto.append(el("h2", null, "Tu mano"), el("p", null, puestas.length ? "Mientras lleves estas cartas, tienes:" : "Lleva hasta tres cartas contigo y cada una te dará su bono en las mesas. Abre una carta de tu álbum para ponerla aquí."));
  if (puestas.length) {
    const bonos = el("ul");
    puestas.forEach((c) => bonos.appendChild(el("li", null, c.bono)));
    texto.appendChild(bonos);
  }
  for (let i = 0; i < d.huecosMano; i++) {
    const h = el("div", "tu-mano-hueco"), c = puestas[i];
    if (c) {
      const ver = el("button"), quitar = el("button", "secundario quitar", "Quitar");
      ver.type = quitar.type = "button";
      ver.appendChild(cartaHanafuda(c.id, c.rareza));
      ver.setAttribute("aria-label", c.nombre + ", " + c.bono + ". Ver en grande");
      ver.addEventListener("click", () => abrirVitrina(c.id));
      quitar.setAttribute("aria-label", "Quitar " + c.nombre + " de la mano");
      quitar.addEventListener("click", () => ponerMano(d.mano.filter((x) => x !== c.id)));
      h.append(ver, el("strong", null, c.nombre), quitar);
      if (c.id === gachaUI.estrena) { h.classList.add("nueva"); gachaUI.estrena = null; }
    } else h.appendChild(el("div", "tu-mano-vacio", "Hueco libre"));
    huecos.appendChild(h);
  }
  caja.append(texto, huecos);
  return caja;
}

async function ponerMano(cartas, estrena) {
  try {
    const r = await api("/api/gacha/mano", "POST", { cartas });
    gachaUI.datos.mano = r.mano;
    gachaUI.estrena = estrena || null;
    sonar(estrena ? "florecer" : "carta");
    refrescarGacha();
    return true;
  } catch (e) { mensajeGacha(e.message, true); return false; }
}

function fichaAlbum(c) {
  const la = c.cantidad > 0;
  const enUso = gachaUI.datos.equipada === c.id, enMano = gachaUI.datos.mano.includes(c.id);
  const b = el("button", "album-carta" + (la ? "" : " falta") + (enUso ? " en-uso" : "") + (enMano ? " llevada" : ""));
  b.type = "button";
  b.dataset.id = c.id;
  b.disabled = !la;
  b.appendChild(la ? cartaHanafuda(c.id, c.rareza) : dorsoHanafuda());
  b.appendChild(el("span", "album-rareza " + c.rareza.toLowerCase(), c.rareza));
  if (c.cantidad > 1) b.appendChild(el("span", "album-cantidad", "×" + c.cantidad));
  b.append(el("strong", null, la ? c.nombre : "Sin descubrir"), el("span", "album-bono", la ? c.bono : ""), el("small", null, enMano ? "En tu mano" : enUso ? "Dorso del blackjack" : la ? c.mes : c.serie === "jefes" ? "Véncelo en la carrera" : ""));
  if (la) {
    b.title = "Ver en grande";
    b.addEventListener("click", () => abrirVitrina(c.id));
  }
  return b;
}

async function equiparCarta(id) {
  try {
    const r = await api("/api/gacha/equipar", "POST", { carta: id });
    gachaUI.datos.equipada = r.equipada;
    sonar("carta");
    refrescarGacha();
    mensajeGacha(id ? "Este será el dorso de tus cartas en el blackjack." : "Vuelves al dorso normal.");
  } catch (e) { mensajeGacha(e.message, true); }
}

function mensajeGacha(texto, error) {
  const m = $("gacha-mensaje");
  if (!m) return;
  m.textContent = texto || "";
  m.classList.toggle("error-texto", !!error);
}

/* ---------- Tirar y revelar ---------- */
async function tirarGacha(veces) {
  if (gachaUI.ocupado) return;
  gachaUI.ocupado = true;
  mensajeGacha("");
  try {
    const r = await api("/api/gacha/tirar", "POST", { veces });
    ponerSaldo(r.saldo - r.devuelto);           // primero se ve el cobro; lo devuelto llega al terminar
    sonar("fichas");
    gachaUI.foco = null;
    await revelarTirada(r, veces);
  } catch (e) {
    sonar("error");
    mensajeGacha(e.message, true);
  } finally {
    gachaUI.ocupado = false;
  }
}

function pausa(ms) { return new Promise((r) => setTimeout(r, ms)); }

/* ---------- Voltear una carta ---------- */
const LUZ_CARTA = { R: [150, 190, 255], SR: [190, 140, 255], SSR: [255, 205, 100] };
const TONOS_PETALO = { SR: ["#d9b3ff", "#b98aff", "#f0a0e0", "#fff"], SSR: ["#fff3c9", "#ffd873", "#f0a0b4", "#e8485f"] };

/*
  Una carta boca abajo que se voltea según su rareza. La usan la tirada y los cofres.
    R: salta, gira y la cruza un destello · SR: tiembla, da vuelta y media y suelta pétalos · SSR: columna de luz, tres vueltas y una onda dorada
  op = { chispas, lienzo, espera, saltado }; devuelve { b, c, voltear }. voltear() termina cuando la carta ya se ve.
*/
function crearVolteo(c, i, op) {
  const rareza = c.rareza, b = el("button", "volteo " + rareza.toLowerCase());
  b.type = "button";
  b.setAttribute("aria-label", "Carta " + (i + 1) + ", boca abajo");
  b.style.setProperty("--i", String(i));
  const giro = el("span", "volteo-giro"), cara = el("span", "volteo-cara"), reverso = el("span", "volteo-reverso");
  cara.append(cartaHanafuda(c.id, rareza), el("i", "volteo-barrido"));
  if (c.nueva) cara.appendChild(el("span", "volteo-sello", "Nueva"));
  reverso.appendChild(dorsoHanafuda());
  giro.append(reverso, cara);
  const datos = el("span", "volteo-datos");
  datos.append(el("strong", null, c.nombre), el("small", c.nueva ? "nueva-carta" : "repetida", c.nueva ? "Nueva" : "Repetida: +" + c.devuelve.toLocaleString("es", MILES)));
  if (c.piedad) datos.appendChild(el("small", "por-piedad", "Por piedad"));
  b.append(el("i", "volteo-rayos"), giro, datos);

  const centro = () => { const p = op.lienzo.getBoundingClientRect(), r = giro.getBoundingClientRect(); return [r.left - p.left + r.width / 2, r.top - p.top + r.height / 2, r.width, r.height]; };
  const saltar = (n, fuerza) => {                                  // chispas que salen del borde de la carta
    const [x, y, w, h] = centro();
    op.chispas.soltar(n, () => { const a = entre(0, 6.283), q = entre(0.25, 1) * fuerza, k = Math.cos(a), s = Math.sin(a); return { x: x + k * w * 0.46, y: y + s * h * 0.46, vx: k * q, vy: s * q, g: 90, roce: 0.955, vida: entre(0.4, 1.1), r: entre(2, 6), color: LUZ_CARTA[rareza], tipo: "luz", titila: Math.random() < 0.4 }; });
  };
  const petalos = (n) => {
    const [x, y, w] = centro(), tonos = TONOS_PETALO[rareza];
    op.chispas.soltar(n, () => ({ x: x + entre(-0.4, 0.4) * w, y, vx: entre(-210, 210), vy: entre(-330, -60), g: 330, roce: 0.975, vida: entre(1, 2), r: entre(4, 8), vg: entre(-6, 6), giro: entre(0, 6), tono: tonos[Math.floor(Math.random() * tonos.length)], tipo: "viruta" }));
  };
  const onda = () => { const o = el("i", "volteo-onda"); b.appendChild(o); setTimeout(() => o.remove(), 900); };

  let hecho = null;
  const girar = async () => {
    const especial = rareza !== "R";
    b.classList.add("volteando");
    if (!op.saltado()) {
      if (especial) {                                              // se carga: tiembla y las demás se apagan
        b.classList.add("cargando");
        if (b.parentNode) b.parentNode.classList.add("con-foco");
        sonar(rareza === "SSR" ? "tension" : "lanzarcana");
        const [x, y, w, h] = centro();                             // la luz acude a la carta
        op.chispas.soltar(rareza === "SSR" ? 70 : 34, () => { const a = entre(0, 6.283), d = entre(0.9, 1.7) * h, t = entre(0.35, 0.62); return { x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, vx: -Math.cos(a) * (d - w * 0.3) / t, vy: -Math.sin(a) * (d - w * 0.3) / t, vida: t, espera: entre(0, 0.25), r: entre(2, 5), color: LUZ_CARTA[rareza], tipo: "luz" }; });
        await op.espera(rareza === "SSR" ? 820 : 520);
        b.classList.remove("cargando");
      }
      if (!op.saltado()) b.classList.add("gira");
    }
    b.classList.add("abierta");
    b.setAttribute("aria-label", c.nombre + ", " + rareza + (c.nueva ? ", nueva" : ", repetida"));
    if (op.saltado()) return;
    sonar("carta");
    await op.espera({ R: 330, SR: 560, SSR: 860 }[rareza]);        // hasta que la cara mira al frente
    if (especial && b.parentNode) b.parentNode.classList.remove("con-foco");
    if (op.saltado()) return;
    b.classList.add("aterriza");
    if (rareza === "R") { saltar(12, 150); return; }
    onda();
    saltar(rareza === "SSR" ? 120 : 54, rareza === "SSR" ? 520 : 320);
    petalos(rareza === "SSR" ? 46 : 22);
    sonar(rareza === "SSR" ? "florecer" : "brillo");
    if (rareza === "SSR" && b.parentNode) b.parentNode.animate([0, 7, -6, 4, -2, 0].map((q) => ({ transform: "translate(" + q + "px, " + -q * 0.6 + "px)" })), { duration: 360 });
    await op.espera(rareza === "SSR" ? 520 : 240);
  };
  const voltear = () => (hecho = hecho || girar());
  return { b, c, voltear, empezada: () => !!hecho };
}

async function revelarTirada(r, veces) {
  const mejor = ["SSR", "SR", "R"].find((x) => r.cartas.some((c) => c.rareza === x));
  const capa = el("div", "tirada");
  capa.id = "tirada";
  capa.setAttribute("role", "dialog");
  capa.setAttribute("aria-modal", "true");
  capa.setAttribute("aria-label", "Tus cartas del gacha");
  const saltar = el("button", "secundario tirada-saltar", "Saltar");
  saltar.type = "button";
  const escena = el("div", "tirada-escena");
  const pie = el("div", "tirada-pie");
  capa.append(saltar, escena, pie);
  document.body.appendChild(capa);
  document.body.classList.add("sin-desplazar");
  saltar.focus();

  let saltado = reducir, avisarSalto;
  const salto = new Promise((ok) => { avisarSalto = ok; });
  const esperar = (ms) => (saltado ? Promise.resolve() : Promise.race([pausa(ms), salto]));
  saltar.addEventListener("click", () => { saltado = true; avisarSalto(); });
  const chispas = chispear(escena, { tope: 900, escala: 1 });

  // 1. Ocho cartas vuelan en espiral hasta el mazo. La luz empieza azul y sube de color si viene algo mejor dentro
  if (!saltado) {
    const mazo = el("div", "mazo r"), vuelo = el("div", "mazo-vuelo");
    for (let i = 0; i < 8; i++) { const v = el("span"); v.style.setProperty("--i", String(i)); v.appendChild(dorsoHanafuda()); vuelo.appendChild(v); }
    mazo.append(el("i", "mazo-aura"), el("i", "mazo-anillo"), dorsoHanafuda(), dorsoHanafuda(), dorsoHanafuda(), vuelo);
    escena.appendChild(mazo);
    sonar("fichas");
    await esperar(980);
    sonar("invocar");
    mazo.classList.add("carga");
    const medio = () => [escena.clientWidth / 2, escena.clientHeight / 2 + 30];
    const subidas = ["R", "SR", "SSR"].slice(1, ["R", "SR", "SSR"].indexOf(mejor) + 1);
    await esperar(620);
    for (const x of subidas) {
      if (saltado) break;
      mazo.classList.remove("r", "sr");
      mazo.classList.add(x.toLowerCase(), "sube");
      sonar(x === "SSR" ? "racha" : "brillo");
      const [cx, cy] = medio();
      chispas.soltar(x === "SSR" ? 110 : 60, () => { const a = entre(0, 6.283), q = entre(0.4, 1) * (x === "SSR" ? 620 : 430); return { x: cx, y: cy, vx: Math.cos(a) * q, vy: Math.sin(a) * q, roce: 0.95, vida: entre(0.5, 1), r: entre(3, 7), color: LUZ_CARTA[x], tipo: "luz" }; });
      await esperar(460);
      mazo.classList.remove("sube");
      await esperar(40);
    }
    await esperar(360);
    mazo.classList.add("estalla");
    if (!saltado) {
      const [cx, cy] = medio(), tonos = TONOS_PETALO[mejor] || ["#d83350", "#f5dfa3", "#8fb4ff", "#fff"];
      chispas.soltar(60, () => { const a = entre(0, 6.283), q = entre(0.3, 1) * 760; return { x: cx, y: cy, vx: Math.cos(a) * q, vy: Math.sin(a) * q - 60, g: 260, roce: 0.96, vida: entre(0.8, 1.7), r: entre(4, 9), vg: entre(-9, 9), giro: entre(0, 6), tono: tonos[Math.floor(Math.random() * tonos.length)], tipo: "viruta" }; });
      sonar("petardo");
    }
    await esperar(380);
    mazo.remove();
  }

  // 2. Las cartas boca abajo: se voltean al tocarlas
  const mesa = el("div", "tirada-cartas" + (r.cartas.length === 1 ? " una" : ""));
  escena.appendChild(mesa);
  const piezas = r.cartas.map((c, i) => {
    const pieza = crearVolteo(c, i, { chispas, lienzo: escena, espera: esperar, saltado: () => saltado });
    pieza.b.addEventListener("click", () => descubrir(pieza));
    mesa.appendChild(pieza.b);
    return pieza;
  });
  const fin = Promise.all(piezas.map((p) => new Promise((ok) => { p.lista = ok; })));
  async function descubrir(p) {
    if (p.empezada() || gachaUI.enLuz) return;
    if (p.c.rareza === "SSR" && !saltado) await mostrarLuz(capa, p.c, esperar);
    await p.voltear();
    p.lista();
  }

  const todas = el("button", null, r.cartas.length === 1 ? "Voltear" : "Voltear todas");
  todas.type = "button";
  todas.addEventListener("click", async () => {
    if (gachaUI.enLuz) return;
    todas.disabled = true;
    for (const p of piezas) {
      if (p.empezada()) continue;
      if (p.c.rareza === "R") { descubrir(p); await esperar(190); }   // las comunes, en cadena; las buenas, de una en una
      else await descubrir(p);
    }
  });
  pie.appendChild(todas);
  const abrirResto = () => piezas.forEach((p) => p.voltear().then(p.lista));
  saltar.addEventListener("click", abrirResto);
  if (saltado) abrirResto();
  else todas.focus();
  await fin;

  // 3. Resumen
  saltar.remove();
  try { gachaUI.datos = await api("/api/gacha"); } catch (e) { /* el álbum se actualizará en la próxima visita */ }
  ponerSaldo(r.saldo);
  revisarLogros(true);
  refrescarGacha();
  refrescarCartel();
  const nuevas = r.cartas.filter((c) => c.nueva).length;
  const partes = [nuevas === 0 ? "Ninguna carta nueva" : nuevas === 1 ? "1 carta nueva" : nuevas + " cartas nuevas"];
  if (r.devuelto > 0) partes.push("recuperas " + chelines(r.devuelto));
  const otra = el("button", null, "Repetir: " + chelines(veces === 10 ? gachaUI.datos.precioDiez : gachaUI.datos.precioUna));
  otra.type = "button";
  const volver = el("button", "secundario", "Ver el álbum");
  volver.type = "button";
  const cuanto = el("div", "gacha-piedad");
  cuanto.append(...medidoresPiedad(gachaUI.datos.piedad));
  pie.replaceChildren(el("p", null, partes.join(" y ") + "."), cuanto, volver, otra);
  volver.focus();

  await new Promise((ok) => {
    const cerrar = (repetir) => {
      document.removeEventListener("keydown", tecla);
      capa.remove();
      document.body.classList.remove("sin-desplazar");
      $("gacha-tirar-" + veces).focus({ preventScroll: true });
      ok();
      if (repetir) setTimeout(() => tirarGacha(veces), 0);
    };
    const tecla = (ev) => { if (ev.key === "Escape") cerrar(false); };
    document.addEventListener("keydown", tecla);
    volver.addEventListener("click", () => cerrar(false));
    otra.addEventListener("click", () => cerrar(true));
  });
}

// Una de las cinco luces. Primero, a oscuras, la carta late y se agrieta; luego la pantalla entera se vuelve dorada
async function mostrarLuz(capa, c, esperar) {
  gachaUI.enLuz = true;
  const luz = el("div", "luz previa"), cerrada = el("div", "luz-cerrada"), grietas = svg("svg", { viewBox: "0 0 100 142", "aria-hidden": "true" });
  ["M50 71 L38 52 L44 38 L30 20 L34 0", "M50 71 L66 58 L62 44 L80 30 L100 26", "M50 71 L70 84 L68 102 L88 116 L90 142", "M50 71 L34 88 L36 104 L16 118 L10 142", "M50 71 L28 70 L16 60 L0 62", "M50 71 L72 72 L84 64 L100 70"]
    .forEach((d, i) => { const p = svg("path", { d, pathLength: 1 }); p.style.setProperty("--i", String(i % 3)); grietas.appendChild(p); });
  cerrada.append(dorsoHanafuda(), grietas);
  luz.appendChild(cerrada);
  capa.appendChild(luz);
  let tocar;
  const toque = new Promise((ok) => { tocar = ok; });
  setTimeout(() => luz.addEventListener("click", tocar), 350);
  for (let i = 0; i < 3; i++) { sonar("latido"); await Promise.race([esperar(430), toque]); }

  const k = el("span", "luz-kanji", "光");
  k.lang = "ja";
  k.setAttribute("aria-hidden", "true");
  const texto = el("div", "luz-texto");
  texto.append(el("span", "luz-rareza", "SSR"), el("strong", null, c.nombre), el("small", null, c.mes || "Carta especial"));
  luz.classList.remove("previa");
  luz.replaceChildren(el("i", "luz-rayos"), el("i", "luz-rayos dos"), k, el("i", "luz-onda"), el("i", "luz-onda dos"), cartaHanafuda(c.id, "SSR"), texto);
  const chispas = chispear(luz, { tope: 600, escala: 1 });
  const W = innerWidth, H = innerHeight, tonos = TONOS_PETALO.SSR;
  chispas.soltar(170, () => { const a = entre(0, 6.283), q = entre(0.3, 1) * W * 0.62; return { x: W / 2, y: H * 0.42, vx: Math.cos(a) * q, vy: Math.sin(a) * q * 0.8, roce: 0.955, vida: entre(0.7, 1.6), r: entre(4, 10), color: LUZ_CARTA.SSR, tipo: "luz", titila: Math.random() < 0.3 }; });
  chispas.soltar(90, () => ({ x: entre(-0.05, 1) * W, y: entre(-60, -10), vx: entre(20, 90), vy: entre(90, 210), vida: entre(3, 5), espera: entre(0, 2.4), r: entre(5, 10), vg: entre(-3, 3), giro: entre(0, 6), tono: tonos[Math.floor(Math.random() * tonos.length)], tipo: "viruta" }));
  sonar("luz");
  let otra;
  const segundo = new Promise((ok) => { otra = ok; });
  setTimeout(() => luz.addEventListener("click", otra), 500);
  await Promise.race([esperar(3600), segundo]);
  luz.classList.add("fuera");
  await esperar(260);
  luz.remove();
  gachaUI.enLuz = false;
}

/* ---------- La vitrina: una carta en grande, que se inclina y brilla con el mouse o el dedo ---------- */
function abrirVitrina(id) {
  const mias = gachaUI.datos.cartas.filter((c) => c.cantidad > 0);
  let k = Math.max(0, mias.findIndex((c) => c.id === id));
  const capa = el("div", "vitrina");
  capa.id = "vitrina";
  capa.setAttribute("role", "dialog");
  capa.setAttribute("aria-modal", "true");
  capa.setAttribute("aria-label", "Carta ampliada");
  const marco = el("div", "vitrina-carta"), datos = el("div", "vitrina-datos");
  const flecha = (texto, nombre, paso) => {
    const b = el("button", "vitrina-flecha " + (paso < 0 ? "antes" : "luego"), texto);
    b.type = "button";
    b.setAttribute("aria-label", nombre);
    b.addEventListener("click", () => pasar(paso));
    b.hidden = mias.length < 2;
    return b;
  };
  const pintar = (lado) => {
    const c = mias[k], enUso = gachaUI.datos.equipada === c.id;
    const carta = cartaHanafuda(c.id, c.rareza);
    marco.replaceChildren(carta);
    if (!reducir) carta.animate([{ transform: "rotateY(" + lado * 70 + "deg) scale(.8)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 320, easing: "cubic-bezier(.2, .9, .3, 1.1)" });
    const d = gachaUI.datos, enMano = d.mano.includes(c.id), cambio = el("div", "vitrina-cambio");
    const mano = el("button", enMano ? "secundario" : "", enMano ? "Quitar de la mano" : "Llevar en la mano");
    mano.type = "button";
    mano.id = "vitrina-mano";
    const poner = async (lista) => { if (await ponerMano(lista, enMano ? null : c.id)) { pintar(0); $("vitrina-mano").focus(); } };
    mano.addEventListener("click", () => {
      if (enMano) return poner(d.mano.filter((x) => x !== c.id));
      if (d.mano.length < d.huecosMano) return poner([...d.mano, c.id]);
      if (cambio.childElementCount) return cambio.replaceChildren();
      const tres = el("div");                                  // mano llena: se elige cuál sale
      d.mano.forEach((id, i) => {
        const v = d.cartas.find((x) => x.id === id), b = el("button");
        b.type = "button";
        b.append(cartaHanafuda(v.id, v.rareza), el("span", null, v.bono));
        b.setAttribute("aria-label", "Cambiar por " + v.nombre + ", " + v.bono);
        b.addEventListener("click", () => poner(d.mano.map((x, k) => (k === i ? c.id : x))));
        tres.appendChild(b);
      });
      cambio.append(el("p", null, "Tu mano está llena. ¿Cuál cambias?"), tres);
      tres.firstChild.focus();
    });
    const usar = el("button", "secundario", enUso ? "Quitar del blackjack" : "Usar como dorso en el blackjack");
    usar.type = "button";
    usar.id = "vitrina-usar";
    usar.addEventListener("click", async () => { await equiparCarta(enUso ? "" : c.id); pintar(0); $("vitrina-usar").focus(); });
    const cerrarB = el("button", "secundario", "Cerrar");
    cerrarB.type = "button";
    cerrarB.addEventListener("click", cerrar);
    const botones = el("div", "vitrina-botones");
    botones.append(mano, usar, cerrarB);
    datos.replaceChildren(el("span", "vitrina-rareza " + c.rareza.toLowerCase(), { R: "Común (R)", SR: "Épica (SR)", SSR: "Especial (SSR)" }[c.rareza]), el("h2", null, c.nombre), el("p", "vitrina-bono", c.bonoTexto), el("p", null, c.mes + ". " + (c.cantidad === 1 ? "Tienes una." : "Tienes " + c.cantidad + ".")), botones, cambio);
  };
  const pasar = (paso) => { k = (k + paso + mias.length) % mias.length; sonar("carta"); pintar(paso); };
  const tecla = (ev) => {
    if (ev.key === "Escape") return cerrar();
    if (ev.key === "ArrowRight" && mias.length > 1) pasar(1);
    if (ev.key === "ArrowLeft" && mias.length > 1) pasar(-1);
    if (ev.key === "Tab") {                       // el foco no se escapa de la ventana
      const f = [...capa.querySelectorAll("button:not([hidden])")], i = f.indexOf(document.activeElement);
      ev.preventDefault();
      f[(i + (ev.shiftKey ? -1 : 1) + f.length) % f.length].focus();
    }
  };
  function cerrar() {
    document.removeEventListener("keydown", tecla);
    capa.remove();
    document.body.classList.remove("sin-desplazar");
    const b = document.querySelector('.album-carta[data-id="' + mias[k].id + '"]');
    if (b) b.focus({ preventScroll: true });
  }
  capa.append(flecha("‹", "Carta anterior", -1), marco, datos, flecha("›", "Carta siguiente", 1));
  capa.addEventListener("click", (ev) => { if (ev.target === capa) cerrar(); });
  document.addEventListener("keydown", tecla);
  document.body.appendChild(capa);
  document.body.classList.add("sin-desplazar");
  pintar(0);
  sonar(mias[k].rareza === "R" ? "carta" : "brillo");
  $("vitrina-mano").focus();
}

// La luz sobre las cartas: la posición del puntero decide la inclinación y por dónde pasa el reflejo
function iluminarCartas() {
  let actual = null;
  const soltar = () => { if (actual) ["--gx", "--gy", "--mx", "--my", "--luz-on"].forEach((v) => actual.style.removeProperty(v)); actual = null; };
  const mover = (ev) => {
    const marco = ev.target.closest ? ev.target.closest(".album-carta:not(.falta), .vitrina-carta, .volteo.abierta, .gacha-abanico .hf, .luz .hf") : null;
    const carta = marco && (marco.classList.contains("hf") ? marco : marco.querySelector(".hf"));
    if (carta !== actual) soltar();
    if (!carta || reducir) return;
    actual = carta;
    const r = marco.getBoundingClientRect(), x = Math.min(1, Math.max(0, (ev.clientX - r.left) / r.width)), y = Math.min(1, Math.max(0, (ev.clientY - r.top) / r.height));
    const fuerza = marco.classList.contains("vitrina-carta") ? 17 : 13;
    carta.style.setProperty("--gy", ((x - 0.5) * 2 * fuerza).toFixed(1) + "deg");
    carta.style.setProperty("--gx", ((0.5 - y) * 2 * fuerza).toFixed(1) + "deg");
    carta.style.setProperty("--mx", (x * 100).toFixed(0) + "%");
    carta.style.setProperty("--my", (y * 100).toFixed(0) + "%");
    carta.style.setProperty("--luz-on", "1");
  };
  document.addEventListener("pointermove", mover, { passive: true });
  document.addEventListener("pointerdown", mover, { passive: true });
  document.addEventListener("pointerleave", soltar);
}

/* ---------- Accesos: portada, barra y el local de la calle ---------- */
function refrescarCartel() {
  const c = $("cartel-gacha"), d = gachaUI.datos;
  if (!c) return;
  const tengo = d.cartas.filter((x) => x.cantidad > 0).length;
  c.querySelector(".descripcion").textContent = tengo === 0 ? "Consigue tu primera carta por " + chelines(d.precioUna) + "." : "Llevas " + tengo + " de " + d.cartas.length + " cartas en tu álbum.";
}

async function abrirGacha() {
  irA("gacha");
  api("/api/gacha").then((d) => { if (!gachaUI.ocupado) { gachaUI.datos = d; refrescarGacha(); } }).catch(() => {});   // el árbol puede haber cambiado la piedad
  mensajeGacha("");
}

async function prepararGacha() {
  $("portada-cartas").append(...abanico(LUCES));
  try {
    gachaUI.datos = await api("/api/gacha");
  } catch (e) {                                 // servidor sin gacha: el resto del casino funciona igual
    ["abrir-gacha", "gacha-barra", "cartel-gacha"].forEach((id) => $(id).remove());
    return;
  }
  construirGacha();
  refrescarCartel();
  $("abrir-gacha").disabled = false;
  $("abrir-gacha").addEventListener("click", () => { sonar("entrar"); abrirGacha(); });
  $("gacha-barra").addEventListener("click", () => {
    if (!$("gacha").hidden) return irA("lobby");
    sonar("tic");
    abrirGacha();
  });
}
