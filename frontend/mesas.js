"use strict";
/*
  La ruleta europea y el blackjack. Como en animaciones.js, el servidor ya decidió: aquí se representa.
*/

/* ================= Ruleta europea ================= */
// Un plato de madera inclinado en el espacio (CSS 3D). Las medidas van en cqw: 100cqw = el ancho de la rueda.
const PLATO = { pista: 44.2, casilla: 24.9, inclina: 46 };

function crearRotor(orden, colorDe) {
  const n = orden.length, paso = 360 / n;
  const s = svg("svg", { viewBox: "0 0 200 200", class: "rueda-giro rotor", role: "img", "aria-label": "Ruleta europea" });
  const sector = (i, r1, r2) => { const a = i * paso - paso / 2, b = a + paso, p = (g, r) => puntoRueda(g, r).join(" "); return "M" + p(a, r1) + " A" + r1 + " " + r1 + " 0 0 1 " + p(b, r1) + " L" + p(b, r2) + " A" + r2 + " " + r2 + " 0 0 0 " + p(a, r2) + " Z"; };
  orden.forEach((num, i) => {
    const c = colorDe(num), t = svg("text", { x: 100, y: 16.5, "text-anchor": "middle", transform: "rotate(" + i * paso + " 100 100)", class: "casilla-texto " + c });
    t.textContent = String(num);
    s.append(svg("path", { d: sector(i, 98, 78), class: "casilla " + c }), svg("path", { d: sector(i, 78, 55), class: "casilla bolsillo " + c }), t);
  });
  for (let i = 0; i < n; i++) { const a = i * paso - paso / 2, [x1, y1] = puntoRueda(a, 78), [x2, y2] = puntoRueda(a, 55); s.appendChild(svg("path", { d: "M" + x1 + " " + y1 + " L" + x2 + " " + y2, class: "tabique" })); }
  [98, 78, 55].forEach((r) => s.appendChild(svg("circle", { cx: 100, cy: 100, r, class: "aro-oro", fill: "none" })));
  const id = idUnico("cono"), g = svg("radialGradient", { id });
  [[0, "#c98b4a"], [0.55, "#8a4a22"], [1, "#4a2110"]].forEach(([offset, color]) => g.appendChild(svg("stop", { offset, "stop-color": color })));
  s.append(g, svg("circle", { cx: 100, cy: 100, r: 54, fill: "url(#" + id + ")" }));
  for (let i = 0; i < 8; i++) { const [x1, y1] = puntoRueda(i * 45, 53), [x2, y2] = puntoRueda(i * 45, 15); s.appendChild(svg("path", { d: "M" + x1 + " " + y1 + " L" + x2 + " " + y2, class: "radio-cono" })); }
  return s;
}

function montarEuropea(orden, colorDe) {
  const caja = el("div", "rueda europea"), plato = el("div", "plato"), rotor = crearRotor(orden, colorDe);
  for (let i = 5; i > 0; i--) { const c = el("i", "canto"); c.style.transform = "translateZ(" + -i * 0.9 + "cqw)"; plato.appendChild(c); }
  plato.append(el("i", "cuenco"), rotor, el("i", "plato-brillo"));
  for (let i = 0; i < 8; i++) { const r = el("i", "rombo"); r.style.transform = "rotate(" + (i * 45 + 22) + "deg) translateY(-40.6cqw) translateZ(.4cqw)" + (i % 2 ? " rotate(90deg)" : ""); plato.appendChild(r); }
  [[15, 1], [12, 2.2], [8, 3.6], [5, 5], [5, 5.8], [5, 6.6], [8.5, 7.4], [6, 8.4], [3.4, 9.4]].forEach(([d, z], i) => { const t = el("i", "torreta" + (i === 6 ? " copa" : "")); t.style.cssText = "width:" + d + "cqw;height:" + d + "cqw;margin:" + -d / 2 + "cqw;transform:translateZ(" + z + "cqw)"; plato.appendChild(t); });
  const sombra = el("i", "bola-sombra"), bola = el("i", "bola"), centro = el("div", "rueda-marcador");
  plato.append(sombra, bola);
  caja.append(el("i", "plato-suelo"), plato, centro);
  const ponerBola = (grados, radio, alto) => {
    const a = grados * Math.PI / 180, x = Math.sin(a) * radio, y = -Math.cos(a) * radio, piso = Math.max(0, (radio - 30) * 0.22);   // el cuenco sube hacia el borde
    sombra.style.transform = "translate3d(" + x.toFixed(2) + "cqw, " + y.toFixed(2) + "cqw, " + (piso + 0.3).toFixed(2) + "cqw) scale(" + (1 + alto * 0.08).toFixed(2) + ")";
    bola.style.transform = "translate3d(" + x.toFixed(2) + "cqw, " + y.toFixed(2) + "cqw, " + (piso + alto + 1.5).toFixed(2) + "cqw) rotateX(" + -PLATO.inclina + "deg)";
  };
  return { caja, rotor, bola, sombra, centro, ponerBola };
}

// Lleva la bola hasta la casilla 'indice'. La rueda gira hacia un lado y la bola corre hacia el otro.
function girarEuropea(r, indice, total, parada) {
  const paso = 360 / total, inicio = anguloReposo(), falta = (((parada - indice * paso - inicio) % 360) + 360) % 360, destino = inicio + 360 * 3 + falta;
  const quieta = () => { r.rotor.style.transform = "rotate(" + destino.toFixed(2) + "deg)"; r.ponerBola(destino + indice * paso, PLATO.casilla, 0); };
  const repetido = sesion.vistas.ruletaEuropea === indice;
  sesion.vistas.ruletaEuropea = indice;
  if (repetido || reducir) { quieta(); return null; }

  const dur = giroMs() + 1100, cae = 0.56, toca = 0.7, fija = 0.9;       // partes del giro: la bola deja el borde, toca los números y se queda
  const botes = [[toca, 0.785, 7.5, 7.2], [0.785, 0.845, 4.4, -2.4], [0.845, fija, 2, 2.6]];   // [desde, hasta, altura, cuánto se aparta]
  let golpes = 0, tenso = false;
  sonar("rueda", { dur: dur * cae / 1000, ticks: 110 });
  Zorro.seguirGiro(r.caja, dur * 0.9);
  Luces.sala("accion");
  return reproducir(r.caja, dur, (t) => {
    const q = t / dur, giro = inicio + (destino - inicio) * (1 - Math.pow(1 - q, 1.9)), s = Math.min(1, q / fija);
    const angulo = giro + indice * paso + 360 * 10 * Math.pow(1 - s, 2.15);
    let radio = PLATO.pista, alto = 0;
    if (q > cae && q <= toca) {                        // se descuelga: da en un rombo y cae hacia los números
      const f = (q - cae) / (toca - cae);
      radio = PLATO.pista + (PLATO.casilla + 2 - PLATO.pista) * Math.pow(f, 1.7);
      alto = f > 0.34 && f < 0.72 ? 3.2 * Math.sin(((f - 0.34) / 0.38) * Math.PI) : 0;
      if (golpes === 0 && f > 0.34) { golpes = 1; sonar("clavija", { fuerza: 1 }); }
    } else if (q > toca) {
      radio = PLATO.casilla;
      botes.forEach(([a, b, h, aparta], i) => {
        if (q < a || q >= b) return;
        const f = (q - a) / (b - a), arco = 4 * f * (1 - f);
        alto = h * arco; radio += aparta * arco;
        if (golpes < i + 2) { golpes = i + 2; sonar("clavija", { fuerza: 1 - i * 0.22 }); }
      });
    }
    if (!tenso && q > cae) { tenso = true; Luces.sala("tension"); }
    if (golpes === 4 && q >= fija) { golpes = 5; sonar("parada"); }
    r.rotor.style.transform = "rotate(" + giro.toFixed(2) + "deg)";
    r.ponerBola(angulo, radio, alto);
  }).then(quieta);
}

// El foco del tapete: primero alumbra tu apuesta y, al caer la bola, viaja hasta el número
function enfocarCelda(tapete, celda) {
  let luz = tapete.querySelector(".tapete-luz");
  if (!luz) { luz = el("i", "tapete-luz"); tapete.appendChild(luz); }
  const t = tapete.getBoundingClientRect(), c = celda.getBoundingClientRect();
  luz.style.setProperty("--x", (c.left + c.width / 2 - t.left).toFixed(0) + "px");
  luz.style.setProperty("--y", (c.top + c.height / 2 - t.top).toFixed(0) + "px");
  luz.style.setProperty("--r", Math.max(c.width, c.height) * 0.72 + "px");
}
// Todas las apuestas que paga un número
function celdasQuePagan(n, rojos) {
  if (n === 0) return ["pleno_0"];
  return ["pleno_" + n, rojos.has(n) ? "rojo" : "negro", n % 2 ? "impar" : "par", n <= 18 ? "falta" : "pasa", "docena_" + Math.ceil(n / 12), "columna_" + (((n - 1) % 3) + 1)];
}

/* ================= Blackjack ================= */
function sumarCartas(cartas) {                          // solo para el marcador mientras se descubren; el resultado lo da el servidor
  let v = 0, ases = 0;
  cartas.forEach((c) => { if (c.oculta) return; const x = VALORES[c.valor]; if (x === "A") { ases++; v += 11; } else v += /[JQK]/.test(x) ? 10 : Number(x); });
  while (v > 21 && ases--) v -= 10;
  return v;
}
function ponerReverso(nodo) {                           // la otra cara, mientras la carta está en el aire
  const r = el("div", "carta oculta reverso");
  vestirDorso(r);
  nodo.appendChild(r);
  nodo.classList.add("volando");
  return () => { r.remove(); nodo.classList.remove("volando"); };
}
function repartirCarta(nodo, zapato, espera, dur) {     // sale de la caja boca abajo, resbala por el paño y se da la vuelta
  const a = zapato.getBoundingClientRect(), b = nodo.getBoundingClientRect(), dx = a.left + a.width / 2 - b.left - b.width / 2, dy = a.top + a.height / 2 - b.top - b.height / 2;
  const tapada = nodo.classList.contains("oculta"), vuelta = tapada ? 0 : 180, limpiar = tapada ? () => {} : ponerReverso(nodo);
  const p = (x, y, z, giro, cara) => "perspective(900px) translate3d(" + x.toFixed(0) + "px, " + y.toFixed(0) + "px, " + z + "px) rotate(" + giro + "deg) rotateY(" + cara + "deg)";
  nodo.animate([
    { transform: p(dx, dy, 0, -24, vuelta), opacity: 0, easing: "cubic-bezier(.25, .7, .35, 1)" },
    { opacity: 1, offset: 0.06 },
    { transform: p(dx * 0.04, dy * 0.04, 10, 3, vuelta), offset: 0.56, easing: "ease-in-out" },
    { transform: p(0, 0, 60, 0, vuelta * 0.5), offset: 0.78, easing: "ease-in-out" },
    { transform: p(0, 0, 0, 0, 0) }], { duration: dur, delay: espera, fill: "backwards" }).finished.then(limpiar, limpiar);
  setTimeout(() => sonar("carta"), espera + 40);
}
function destaparCarta(nodo, espera, dur, lento) {      // la carta oculta del crupier; si la mano está reñida, asoma la esquina y se lo piensa
  const limpiar = ponerReverso(nodo), p = (z, x, y) => "perspective(900px) translateZ(" + z + "px) rotateX(" + x + "deg) rotateY(" + y + "deg)";
  const cuadros = lento ? [{ transform: p(0, 0, 180) }, { transform: p(26, 10, 142), offset: 0.3, easing: "ease-in-out" }, { transform: p(20, 6, 158), offset: 0.48, easing: "ease-in-out" }, { transform: p(34, 10, 128), offset: 0.66, easing: "cubic-bezier(.5, 0, .2, 1)" }, { transform: p(0, 0, 0) }]
    : [{ transform: p(0, 0, 180) }, { transform: p(46, 0, 90), offset: 0.5 }, { transform: p(0, 0, 0) }];
  nodo.animate(cuadros, { duration: dur, delay: espera, fill: "backwards", easing: lento ? "ease-in-out" : "linear" }).finished.then(limpiar, limpiar);
  setTimeout(() => sonar("carta"), espera + dur * (lento ? 0.72 : 0.2));
}

// e = null dibuja la mesa vacía (antes de apostar), con los huecos donde irán las cartas
function renderBlackjack(e, cont) {
  const d = e ? e.datos : { crupier: [], jugador: [] }, mesa = el("div", "mesa-juego mesa-bj"), zapato = crearZapato();
  const antes = sesion.vistas.bj || { crupier: [], jugador: [] };
  const lado = (id, nombre, cartas) => {
    const m = el("div", "mano lado-" + id), h = el("h3", null, nombre), f = el("div", "cartas"), piezas = cartas.map(carta);
    f.append(...piezas);
    for (let i = piezas.length; i < HUECO_CARTA.n; i++) f.appendChild(el("div", "hueco " + HUECO_CARTA.clase));
    m.append(h, f);
    return { m, h, nombre, piezas, cartas, previas: antes[id] };
  };
  const crupier = lado("crupier", "Crupier", d.crupier), tu = lado("jugador", "Tú", d.jugador);
  mesa.append(zapato, arcoTexto("El crupier pide hasta 17", "arco-bj"), crupier.m, tu.m);
  cont.appendChild(mesa);
  if (!e) return null;
  sesion.vistas.bj = { crupier: crupier.piezas.map((p) => p.dataset.k), jugador: tu.piezas.map((p) => p.dataset.k) };

  let cerrada = false;
  const contar = (l, hasta) => { if (!cerrada) l.h.textContent = l.nombre + (hasta && !l.cartas.some((c) => c.oculta) ? " · " + sumarCartas(l.cartas.slice(0, hasta)) : ""); };   // con una carta tapada, el crupier no enseña su suma
  const cerrar = (animar) => {
    cerrada = true;
    mesa.querySelectorAll(".reverso").forEach((x) => x.remove());
    ponerTotal(crupier, e.terminada ? d.valorCrupier : null);
    ponerTotal(tu, d.valorJugador);
    if (!e.terminada || !e.resultado) return;
    const tipo = e.resultado.tipo, gana = tipo === "GANA" ? tu : tipo === "PIERDE" ? crupier : null;
    if (gana) { gana.m.classList.add("gana"); (gana === tu ? crupier : tu).m.classList.add("cede"); }
    if (d.valorJugador > 21) tu.m.classList.add("pasado");
    if (d.valorJugador === 21 && tipo === "GANA") remate21(tu, d.jugador.length === 2, animar);
    if (animar) Luces.final(e);
  };
  function ponerTotal(l, valor) { l.h.textContent = l.nombre + (valor === null ? "" : " · " + valor); }

  const cambio = (l) => l.piezas.map((p, i) => (l.previas[i] === p.dataset.k ? null : { l, i, p, destapa: l.previas[i] === "oculta" })).filter(Boolean);
  const nuevas = { crupier: cambio(crupier), tu: cambio(tu) };
  if (reducir || !(nuevas.crupier.length + nuevas.tu.length)) { cerrar(false); return null; }

  // El orden de una mesa de verdad: una para ti, una para la casa; después tus cartas y al final las del crupier
  const inicial = !tu.previas.length, orden = inicial ? [0, 1].flatMap((i) => [nuevas.tu[i], nuevas.crupier[i]]).filter(Boolean).concat(nuevas.tu.slice(2), nuevas.crupier.slice(2)) : [...nuevas.tu, ...nuevas.crupier];
  const r = ritmo(), renida = e.terminada && !inicial && d.valorJugador >= 17 && d.valorJugador <= 21;
  let t = 0;
  contar(crupier, crupier.cartas.length - nuevas.crupier.length);
  contar(tu, tu.cartas.length - nuevas.tu.length);
  gestoCrupier("repartir");
  orden.forEach(({ l, i, p, destapa }) => {
    let dur = (inicial ? 450 : 520) * r;
    if (destapa) {
      dur = (renida ? 1750 : 560) * r;
      if (renida) setTimeout(() => { Luces.sala("tension"); sonar("tension"); Zorro.mirarNodo(p); }, t);
      destaparCarta(p, t, dur, renida);
    } else repartirCarta(p, zapato, t, dur);
    setTimeout(() => Zorro.seguir([p], 200), t);
    setTimeout(() => { contar(l, i + 1); if (l === tu || e.terminada) l.h.animate([{ transform: "scale(1.28)" }, { transform: "none" }], { duration: 260, easing: "ease-out" }); }, t + dur * 0.9);
    t += inicial ? 165 * r : destapa ? dur + 160 * r : 480 * r;
  });
  return esperar(t + (inicial ? 320 : 180) * r).then(() => cerrar(true));
}

// Con 21 tus cartas se bañan en oro
function remate21(tu, natural, animar) {
  const sello = el("span", "sello-21", natural ? "¡Blackjack!" : "¡Veintiuno!");
  tu.m.classList.add("veintiuno");
  tu.m.appendChild(sello);
  if (!animar) return;
  sello.classList.add("entra");
  sonar("brillo");
  const c = chispear(tu.m, { margen: 90 });
  tu.piezas.forEach((p, k) => c.soltar(natural ? 34 : 16, () => { const a = entre(0, 6.28), q = entre(40, 210); return { x: p.offsetLeft + p.offsetWidth / 2, y: p.offsetTop + p.offsetHeight / 2, vx: Math.cos(a) * q, vy: Math.sin(a) * q - 50, g: 190, roce: 0.97, vida: entre(0.7, 1.5), espera: k * 0.09, r: entre(3, 6), color: [255, 206, 96], titila: true, tipo: "luz" }; }));
}

/* ================= Raspa y gana ================= */
// El reflejo de la lámina: sigue al puntero y solo se ve donde queda metal por raspar
function brilloMetal(marco, latex) {
  const c = el("canvas", "raspa-brillo"), g = c.getContext("2d");
  c.width = c.height = 300;
  c.setAttribute("aria-hidden", "true");
  let x = -80, y = 60, vivo = true, pendiente = false, manda = false;
  const pintar = () => {
    pendiente = false;
    if (!vivo) return;
    g.globalCompositeOperation = "source-over";
    g.clearRect(0, 0, 300, 300);
    g.drawImage(latex, 0, 0);
    g.globalCompositeOperation = "source-in";
    const l = g.createLinearGradient(x - 90, y - 70, x + 90, y + 70), r = g.createRadialGradient(x, y, 0, x, y, 120);
    [[0, 0], [0.38, 0.05], [0.47, 0.75], [0.52, 0.95], [0.57, 0.6], [0.68, 0.06], [1, 0]].forEach(([p, a]) => l.addColorStop(p, "rgba(255,255,255," + a + ")"));
    g.fillStyle = l; g.fillRect(0, 0, 300, 300);
    g.globalCompositeOperation = "source-atop";
    r.addColorStop(0, "rgba(255,246,214,.55)"); r.addColorStop(1, "rgba(255,246,214,0)");
    g.fillStyle = r; g.fillRect(0, 0, 300, 300);
  };
  const repasar = () => { if (!pendiente && vivo) { pendiente = true; requestAnimationFrame(pintar); } };
  const seguir = (ev) => { const b = latex.getBoundingClientRect(); manda = true; x = ((ev.clientX - b.left) * 300) / b.width; y = ((ev.clientY - b.top) * 300) / b.height; repasar(); };
  if (!reducir) {
    marco.appendChild(c);
    marco.addEventListener("pointermove", seguir);
    reproducir(c, 1500, (t) => { if (!manda) { x = -90 + 480 * suave(t / 1500); y = 30 + x * 0.7; repasar(); } });   // un destello de bienvenida
  }
  return { repasar, quitar: () => { vivo = false; marco.removeEventListener("pointermove", seguir); c.remove(); } };
}

// Las tres figuras iguales se encienden una a una y las une un hilo de oro
function encenderFiguras(marco, tres) {
  const c = chispear(marco, { margen: 90 }), centro = (n) => [n.offsetLeft + n.offsetWidth / 2, n.offsetTop + n.offsetHeight / 2];
  const s = svg("svg", { class: "raspa-hilo", viewBox: "0 0 " + marco.clientWidth + " " + marco.clientHeight, "aria-hidden": "true" });
  marco.classList.add("con-premio");
  tres.forEach((celda, i) => setTimeout(() => {
    const [x, y] = centro(celda);
    celda.classList.add("premio", "estalla");
    sonar("clavija", { fuerza: 1 });
    c.soltar(26, () => { const a = entre(0, 6.28), q = entre(60, 230); return { x, y, vx: Math.cos(a) * q, vy: Math.sin(a) * q, g: 120, roce: 0.95, vida: entre(0.5, 1.1), r: entre(3, 6), color: [255, 210, 100], tipo: "luz", titila: true }; });
  }, 180 + i * 260));
  setTimeout(() => {
    const linea = svg("polyline", { points: tres.map((n) => centro(n).join()).join(" "), pathLength: 1 });
    s.appendChild(linea);
    marco.appendChild(s);
    sonar("brillo");
  }, 960);
}

/* ================= Torre del dragón ================= */
// Nubes, relámpagos y la sombra de un dragón que ronda la torre. 'furia' va de 0 (abajo) a 1 (en la cima).
function crearTormenta(ventana) {
  const nodo = el("div", "tormenta"), nubes = el("i", "tormenta-nubes"), sombra = svg("svg", { viewBox: "0 0 420 120", class: "tormenta-dragon", "aria-hidden": "true" });
  nodo.setAttribute("aria-hidden", "true");
  sombra.append(svg("path", { d: "M6 74 C50 20 92 24 120 62 C146 98 182 98 206 62 C232 26 272 24 300 58 C318 80 340 82 356 66", fill: "none", stroke: "#0a0818", "stroke-width": 21, "stroke-linecap": "round" }),
    svg("path", { d: "M350 76 C348 50 372 36 396 44 L418 54 L402 62 L414 70 L388 78 C374 86 356 88 350 76 Z M366 44 L352 20 L380 38 Z M382 40 L378 14 L396 42 Z M100 74 l-8 24 l20 -14 Z M262 52 l-4 30 l20 -18 Z M6 74 L-8 54 L16 60 Z", fill: "#0a0818" }), svg("circle", { cx: 388, cy: 54, r: 3.400, fill: "#ffb52e" }));
  nodo.append(nubes, sombra);
  let nivel = 0, antes = 0;
  function rayo(fuerte) {
    if (reducir || !nodo.isConnected) return;
    const s = svg("svg", { viewBox: "0 0 100 100", preserveAspectRatio: "none", class: "rayo" }), x0 = fuerte ? 50 : Math.random() < 0.5 ? entre(4, 20) : entre(80, 96);
    let x = x0, y = 0, d = "M" + x + " 0", rama = "";
    while (y < 92) { x += entre(-7, 7); y += entre(7, 15); d += " L" + x.toFixed(1) + " " + y.toFixed(1); if (!rama && y > 32) rama = "M" + x + " " + y + " l" + entre(-12, 12).toFixed(1) + " 11 l" + entre(-6, 10).toFixed(1) + " 13"; }
    s.append(svg("path", { d: d + rama, class: "halo" }), svg("path", { d: d + rama }));
    nodo.append(s);
    nodo.classList.remove("relampago");
    void nodo.offsetWidth;
    nodo.classList.add("relampago");
    setTimeout(() => s.remove(), 520);
  }
  const ritmoRayos = setInterval(() => {
    if (!nodo.isConnected) { if (antes++ > 3) clearInterval(ritmoRayos); return; }
    antes = 0;
    if (nivel > 0.2 && Math.random() < 0.12 + nivel * 0.3) rayo(false);
  }, 1300);
  return { nodo, rayo, furia: (f) => { nivel = f; ventana.style.setProperty("--furia", f.toFixed(2)); } };
}
function centroEn(ventana, nodo) { const a = ventana.getBoundingClientRect(), b = nodo.getBoundingClientRect(); return [b.left + b.width / 2 - a.left, b.top + b.height / 2 - a.top]; }
function escupirFuego(ventana, puerta) {
  if (reducir) return;
  const [x, y] = centroEn(ventana, puerta), c = chispear(ventana, { tope: 900, escala: 1 });
  const inicio = performance.now();
  c.emitir((dt, w, h) => {                             // una llamarada que barre la torre de lado a lado
    const q = (performance.now() - inicio) / 1000;
    if (q > 1.15) return c.emitir(null);
    const barre = Math.sin(q * 5.2) * 1.15;
    c.soltar(11, () => { const a = Math.PI / 2 + barre + entre(-0.3, 0.3), v = entre(260, 620); return { x: x + entre(-8, 8), y: y + 8, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6 - 30, g: -240, roce: 0.955, vida: entre(0.4, 0.95), r: entre(14, 34), fuego: true, tipo: "luz", color: [255, 138, 42] }; });
    c.soltar(1, () => ({ x: x + entre(-60, 60), y: y + entre(-20, 30), vx: entre(-40, 40), vy: entre(-110, -50), vida: 1.5, r: entre(12, 22), opaco: 0.28, color: [40, 24, 34], tipo: "humo" }));
  });
}
function abrirLuz(ventana, puerta) {
  const [x, y] = centroEn(ventana, puerta);
  chispear(ventana, {}).soltar(40, () => ({ x: x + entre(-26, 26), y: y + entre(-20, 34), vx: entre(-46, 46), vy: entre(-170, -40), g: -20, roce: 0.975, vida: entre(0.6, 1.4), r: entre(3, 6.5), color: [255, 222, 130], titila: true, tipo: "luz" }));
}

/* ================= El estanque de noche ================= */
function crearNoche() {
  const bichos = Array.from({ length: 16 }, () => ({ x: entre(40, 860), y: entre(30, 370), a: entre(0, 6.28), v: entre(14, 34), f: entre(0, 6.28) }));
  const faroles = [{ x: 250, y: 318, f: 0 }, { x: 640, y: 76, f: 2.4 }];
  const punto = (g, x, y, r, color, op) => { g.globalCompositeOperation = "lighter"; g.globalAlpha = op; g.drawImage(selloLuz(color), x - r, y - r, r * 2, r * 2); g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; };
  return {
    luna(g, t) {                                       // el reflejo, partido en franjas que ondulan
      const x = 448, y = 108, r = 54;
      punto(g, x, y, 210, [170, 200, 255], 0.3);
      for (let k = -r; k < r; k += 4) {
        const ancho = Math.sqrt(r * r - k * k), d = Math.sin(k * 0.17 + t * 1.7) * (2.5 + (k + r) * 0.075);
        g.fillStyle = "rgba(255, 246, 216, " + (0.66 - (k + r) * 0.0026).toFixed(3) + ")";
        g.fillRect(x - ancho + d, y + k, ancho * 2, 3.1);
      }
      for (let k = 0; k < 9; k++) { const w = (30 - k * 2.3) * (0.7 + 0.3 * Math.sin(t * 2 + k)); g.fillStyle = "rgba(255, 246, 216, " + (0.34 - k * 0.034).toFixed(3) + ")"; g.fillRect(x - w + Math.sin(t * 1.5 + k * 1.3) * 9, y + r + 10 + k * 12, w * 2, 2.6); }
    },
    luces(g, t, dt, atraccion) {                       // farolillos a la deriva y luciérnagas
      faroles.forEach((l) => {
        const x = l.x + Math.sin(t * 0.13 + l.f) * 60, y = l.y + Math.sin(t * 0.21 + l.f) * 12, late = 0.85 + Math.sin(t * 5 + l.f) * 0.08;
        punto(g, x, y, 120, [255, 170, 80], 0.5 * late);
        g.save(); g.translate(x, y); g.rotate(Math.sin(t * 0.5 + l.f) * 0.14);
        g.fillStyle = "#3a1c0d"; g.fillRect(-19, -19, 38, 38); g.fillStyle = "#ffcf7a"; g.fillRect(-15, -15, 30, 30); g.fillStyle = "#fff3c9"; g.fillRect(-8, -8, 16, 16);
        g.strokeStyle = "#7a3c1b"; g.lineWidth = 2.5; g.strokeRect(-15, -15, 30, 30); g.beginPath(); g.moveTo(-15, 0); g.lineTo(15, 0); g.moveTo(0, -15); g.lineTo(0, 15); g.stroke();
        g.restore();
      });
      bichos.forEach((b, i) => {
        if (atraccion) { const d = Math.atan2(atraccion.y - b.y, atraccion.x - b.x) - b.a; b.a += Math.atan2(Math.sin(d), Math.cos(d)) * dt * 2.6; }   // si pica algo raro, acuden
        else b.a += (Math.random() - 0.5) * 5 * dt;
        const v = b.v * (atraccion ? 3.4 : 1);
        b.x += Math.cos(b.a) * v * dt; b.y += Math.sin(b.a) * v * dt;
        if (b.x < 10 || b.x > 890 || b.y < 10 || b.y > 390) b.a = Math.atan2(200 - b.y, 450 - b.x);
        const luz = Math.max(0, Math.sin(t * (0.8 + (i % 5) * 0.13) + b.f));
        punto(g, b.x, b.y, 15 + luz * 9, [206, 255, 120], 0.15 + luz * 0.85);
      });
    },
  };
}
