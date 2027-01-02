"use strict";
/*
  La sala del gacha: cartel, tiradas, revelado y álbum. El servidor (GachaService.java) decide qué sale;
  aquí solo se muestra. Usa $, el, svg, api, sonar, ponerSaldo, irA... de app.js y los dibujos de hanafuda.js.
    GET /api/gacha · POST /api/gacha/tirar · POST /api/gacha/equipar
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
function medidoresPiedad(piedad) {
  return ["SR", "SSR"].map((r) => {
    const { cada, faltan } = piedad[r], lleva = cada - faltan;
    const m = el("div", "piedad " + r.toLowerCase() + (faltan === 1 ? " lista" : ""));
    const texto = el("span", "piedad-texto");
    texto.append(el("strong", null, "Carta " + NOMBRES_RAREZA[r] + " (" + r + ")"), el("span", null, faltan === 1 ? "¡Asegurada en la próxima!" : "asegurada en " + faltan));
    const b = el("div", "piedad-barra");
    b.setAttribute("role", "progressbar");
    b.setAttribute("aria-valuemin", "0");
    b.setAttribute("aria-valuemax", String(cada));
    b.setAttribute("aria-valuenow", String(lleva));
    b.setAttribute("aria-label", "Piedad de carta " + NOMBRES_RAREZA[r]);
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
  $("album").replaceChildren(cabecera, series, rejilla);
  $("gacha-reglas").textContent = textoReglas();
}

function fichaAlbum(c) {
  const la = c.cantidad > 0;
  const enUso = gachaUI.datos.equipada === c.id;
  const b = el("button", "album-carta" + (la ? "" : " falta") + (enUso ? " en-uso" : ""));
  b.type = "button";
  b.dataset.id = c.id;
  b.disabled = !la;
  b.appendChild(la ? cartaHanafuda(c.id, c.rareza) : dorsoHanafuda());
  b.appendChild(el("span", "album-rareza " + c.rareza.toLowerCase(), c.rareza));
  if (c.cantidad > 1) b.appendChild(el("span", "album-cantidad", "×" + c.cantidad));
  b.append(el("strong", null, la ? c.nombre : "Sin descubrir"), el("small", null, enUso ? "En uso" : la ? c.mes : c.serie === "jefes" ? "Véncelo en la carrera" : ""));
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

  let saltado = reducir, despertar = () => {};
  const esperar = (ms) => (saltado ? Promise.resolve() : Promise.race([pausa(ms), new Promise((ok) => { despertar = ok; })]));
  saltar.addEventListener("click", () => { saltado = true; despertar(); });

  // 1. El mazo se carga de luz: su color adelanta la mejor carta que viene dentro
  if (!saltado) {
    const mazo = el("div", "mazo " + mejor.toLowerCase());
    mazo.append(el("i", "mazo-aura"), dorsoHanafuda(), dorsoHanafuda(), dorsoHanafuda());
    escena.appendChild(mazo);
    sonar("invocar");
    await esperar(1700);
    mazo.classList.add("estalla");
    await esperar(380);
    escena.replaceChildren();
  }

  // 2. Las cartas boca abajo: se voltean al tocarlas
  const mesa = el("div", "tirada-cartas" + (r.cartas.length === 1 ? " una" : ""));
  escena.appendChild(mesa);
  let quedan = r.cartas.length, avisarFin = () => {};
  const fin = new Promise((ok) => { avisarFin = ok; });
  const piezas = r.cartas.map((c, i) => {
    const b = el("button", "volteo " + c.rareza.toLowerCase());
    b.type = "button";
    b.setAttribute("aria-label", "Carta " + (i + 1) + ", boca abajo");
    b.style.setProperty("--i", String(i));
    const giro = el("span", "volteo-giro");
    const cara = el("span", "volteo-cara");
    cara.appendChild(cartaHanafuda(c.id, c.rareza));
    const reverso = el("span", "volteo-reverso");
    reverso.appendChild(dorsoHanafuda());
    giro.append(reverso, cara);
    const datos = el("span", "volteo-datos");
    datos.append(el("strong", null, c.nombre), el("small", c.nueva ? "nueva-carta" : "repetida", c.nueva ? "Nueva" : "Repetida: +" + c.devuelve.toLocaleString("es", MILES)));
    if (c.piedad) datos.appendChild(el("small", "por-piedad", "Por piedad"));
    b.append(giro, datos);
    b.voltear = () => {
      if (b.classList.contains("abierta")) return;
      b.classList.add("abierta");
      b.setAttribute("aria-label", c.nombre + ", " + c.rareza + (c.nueva ? ", nueva" : ", repetida"));
      if (!saltado) sonar(c.rareza === "R" ? "carta" : "brillo");
      if (--quedan === 0) avisarFin();
    };
    b.addEventListener("click", async () => {
      if (b.classList.contains("abierta") || gachaUI.enLuz) return;
      if (c.rareza === "SSR" && !saltado) await mostrarLuz(capa, c, esperar);
      b.voltear();
    });
    mesa.appendChild(b);
    return { b, c };
  });

  const todas = el("button", null, r.cartas.length === 1 ? "Voltear" : "Voltear todas");
  todas.type = "button";
  todas.addEventListener("click", async () => {
    if (gachaUI.enLuz) return;
    todas.disabled = true;
    for (const { b, c } of piezas) {
      if (b.classList.contains("abierta")) continue;
      if (c.rareza === "SSR" && !saltado) await mostrarLuz(capa, c, esperar);
      b.voltear();
      await esperar(170);
    }
  });
  pie.appendChild(todas);
  saltar.addEventListener("click", () => piezas.forEach(({ b }) => b.voltear()));
  if (saltado) piezas.forEach(({ b }) => b.voltear());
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

// Una de las cinco luces: la pantalla entera se vuelve dorada
async function mostrarLuz(capa, c, esperar) {
  gachaUI.enLuz = true;
  const luz = el("div", "luz");
  const k = el("span", "luz-kanji", "光");
  k.lang = "ja";
  k.setAttribute("aria-hidden", "true");
  const texto = el("div", "luz-texto");
  texto.append(el("span", "luz-rareza", "SSR"), el("strong", null, c.nombre), el("small", null, c.mes));
  luz.append(el("i", "luz-rayos"), k, cartaHanafuda(c.id, "SSR"), texto);
  capa.appendChild(luz);
  sonar("luz");
  await Promise.race([esperar(3400), new Promise((ok) => setTimeout(() => luz.addEventListener("click", ok, { once: true }), 500))]);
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
    const usar = el("button", enUso ? "secundario" : "", enUso ? "Quitar del blackjack" : "Usar como dorso en el blackjack");
    usar.type = "button";
    usar.id = "vitrina-usar";
    usar.addEventListener("click", async () => { await equiparCarta(enUso ? "" : c.id); pintar(0); $("vitrina-usar").focus(); });
    const cerrarB = el("button", "secundario", "Cerrar");
    cerrarB.type = "button";
    cerrarB.addEventListener("click", cerrar);
    const botones = el("div", "vitrina-botones");
    botones.append(usar, cerrarB);
    datos.replaceChildren(el("span", "vitrina-rareza " + c.rareza.toLowerCase(), { R: "Común (R)", SR: "Épica (SR)", SSR: "Especial (SSR)" }[c.rareza]), el("h2", null, c.nombre), el("p", null, c.mes + ". " + (c.cantidad === 1 ? "Tienes una." : "Tienes " + c.cantidad + ".")), botones);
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
  $("vitrina-usar").focus();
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
