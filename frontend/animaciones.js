"use strict";
/*
  Las animaciones de dados, tragamonedas, ruleta de premios, carreras y cohete, y las luces de la sala.
  El resultado siempre lo decide el servidor antes de animar: aquí solo se representa.
*/

/* ================= Luces ================= */
// Bombillas de marquesina: data-luces = reposo · gira · lento · tension · premio · apaga (ver animaciones.css)
// Luz de la sala: data-luz en la mesa = accion · tension · premio · pierde
const Luces = (() => {
  const CON_FOCOS = new Set(["dados", "tragamonedas", "ruleta", "carreras", "crash", "blackjack", "ruleta_europea", "raspa", "torre"]);
  let reloj = 0;

  function bombillas(n, donde) {
    const caja = el("span", "luces");
    caja.setAttribute("aria-hidden", "true");
    for (let i = 0; i < n; i++) {
      const b = el("i"), [x, y] = donde(i / n);
      b.style.cssText = "left:" + x + ";top:" + y + ";--i:" + i + ";--n:" + n;
      b.dataset.p = i % 3;
      caja.appendChild(b);
    }
    return caja;
  }
  function aro(n, radio) {                             // alrededor de una rueda; radio en %
    return bombillas(n, (f) => { const a = (f + 0.5 / n) * 2 * Math.PI; return [(50 + Math.sin(a) * radio).toFixed(2) + "%", (50 - Math.cos(a) * radio).toFixed(2) + "%"]; });
  }
  function marco(ancho, alto, borde) {                 // alrededor de un rectángulo: 'ancho' y 'alto' = bombillas por lado
    const total = 2 * (ancho + alto), pos = (f) => "calc(" + borde + "px + (100% - " + 2 * borde + "px) * " + f.toFixed(4) + ")";
    return bombillas(total, (f) => {
      let k = Math.round(f * total);
      if (k < ancho) return [pos(k / ancho), pos(0)];
      if ((k -= ancho) < alto) return [pos(1), pos(k / alto)];
      if ((k -= alto) < ancho) return [pos(1 - k / ancho), pos(1)];
      return [pos(0), pos(1 - (k - ancho) / alto)];
    });
  }
  function sala(estado, ms) {
    const f = document.querySelector(".fieltro");
    clearTimeout(reloj);
    f.dataset.luz = estado || "";
    if (ms) reloj = setTimeout(() => { f.dataset.luz = ""; }, ms);
  }
  function final(e) {                                  // al acabar la partida
    const tipo = e.resultado && e.resultado.tipo;
    if (tipo === "GANA") sala("premio", 4200);
    else if (tipo === "PIERDE") sala("pierde", 1500);
    else sala("");
  }
  function montar(capa, id) {                          // focos y penumbra, detrás de las piezas del juego
    sala("");
    if (!CON_FOCOS.has(id)) return;
    const focos = el("div", "focos");
    ["a", "b", "c"].forEach((x) => focos.appendChild(el("i", "foco " + x)));
    capa.append(el("div", "penumbra"), focos);
  }
  return { aro, marco, sala, final, montar };
})();

const suave = (x) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };
const ritmo = () => (Recompensas.enFiebre() ? 0.55 : 1);          // en fiebre todo va más rápido
function esperar(ms) { return new Promise((r) => setTimeout(r, ms)); }

// Llama a 'cuadro(t)' con los milisegundos pasados hasta 'ms'; al acabar llama a 'fin', también si la pestaña está oculta
function reproducir(nodo, ms, cuadro) {
  return new Promise((resolver) => {
    const inicio = performance.now();
    let hecho = false;
    const fin = () => { if (!hecho) { hecho = true; cuadro(ms); resolver(); } };
    const paso = (ahora) => {
      if (hecho) return;
      if (!nodo.isConnected || ahora - inicio >= ms) return fin();
      cuadro(Math.max(0, ahora - inicio));
      requestAnimationFrame(paso);
    };
    requestAnimationFrame(paso);
    setTimeout(fin, ms + 80);
  });
}

/* ================= Dados ================= */
// Cubos de verdad: seis caras giradas en el espacio. GIRO_CARA deja cada número mirando hacia ti.
const GIRO_CARA = { 1: [0, 0], 2: [-90, 0], 3: [0, -90], 4: [0, 90], 5: [90, 0], 6: [0, 180] };
const COLOCA_CARA = { 1: "rotateY(0deg)", 2: "rotateX(90deg)", 3: "rotateY(90deg)", 4: "rotateY(-90deg)", 5: "rotateX(-90deg)", 6: "rotateY(180deg)" };

function dado3d(n) {
  const d = el("div", "dado3d");
  d.dataset.k = String(n);
  d.setAttribute("role", "img");
  d.setAttribute("aria-label", "Dado: " + n);
  const vuelo = el("div", "dado-vuelo"), cubo = el("div", "cubo");
  for (let c = 1; c <= 6; c++) {
    const cara = dado(c);
    cara.removeAttribute("role");
    cara.removeAttribute("aria-label");
    cara.classList.add("cara");
    cara.style.transform = COLOCA_CARA[c] + " translateZ(calc(var(--lado) / 2))";
    const relleno = el("span", "dado relleno");        // un cubo liso por dentro: tapa las rendijas de las esquinas redondas
    relleno.style.transform = COLOCA_CARA[c] + " translateZ(calc(var(--lado) * .465))";
    cubo.append(cara, relleno);
  }
  vuelo.appendChild(cubo);
  d.append(el("span", "dado-sombra"), vuelo);
  d.cubo = cubo;
  d.vuelo = vuelo;
  return d;
}

function posarDado(d, n, torcido) {                    // en reposo se ve un poco desde arriba, para que se note el volumen
  const [x, y] = GIRO_CARA[n];
  return d.cubo.style.transform = "rotateX(-16deg) rotateY(" + (torcido * 15).toFixed(1) + "deg) rotateZ(" + (torcido * 7).toFixed(1) + "deg) rotateX(" + x + "deg) rotateY(" + y + "deg)";
}

function lanzarDado(d, n, torcido, desdeArriba, retraso, dur) {
  const final = posarDado(d, n, torcido), [x, y] = GIRO_CARA[n];
  const lado = desdeArriba ? -1 : 1, lateral = (torcido > 0 ? 1 : -1) * (60 + Math.random() * 60);
  const vueltas = "rotateX(-16deg) rotateY(" + (torcido * 15).toFixed(1) + "deg) rotateZ(" + torcido * 260 + "deg) rotateX(" + (x + lado * -1080) + "deg) rotateY(" + (y + 720) + "deg)";
  const op = { duration: dur, delay: retraso, fill: "backwards" };
  d.cubo.animate([{ transform: vueltas, easing: "cubic-bezier(.2, .55, .35, 1)" }, { transform: final }], op);
  // bota tres veces, cada vez más bajo; la sombra se encoge cuando está en el aire
  const salto = (px, dx, dy) => "translate(" + (lateral * dx).toFixed(0) + "px, " + (lado * dy).toFixed(0) + "px) translateY(calc(var(--lado) * " + -px + "))";
  d.vuelo.animate([
    { transform: salto(1.5, 1, 190) + " scale(1.25)", opacity: 0, easing: "cubic-bezier(.45, 0, .9, .6)" },
    { opacity: 1, offset: 0.08 },
    { transform: salto(0, 0.52, 84), offset: 0.34, easing: "cubic-bezier(.15, .6, .5, 1)" },
    { transform: salto(0.72, 0.32, 46), offset: 0.48, easing: "cubic-bezier(.5, 0, .85, .4)" },
    { transform: salto(0, 0.15, 20), offset: 0.63, easing: "cubic-bezier(.15, .6, .5, 1)" },
    { transform: salto(0.24, 0.06, 8), offset: 0.74, easing: "cubic-bezier(.5, 0, .85, .4)" },
    { transform: salto(0, 0, 0), offset: 0.85 }, { transform: "none" }], op);
  d.firstChild.animate([{ transform: "translate(" + lateral + "px, " + lado * 190 + "px) scale(.5)", opacity: 0 }, { transform: "translate(" + lateral * 0.52 + "px, " + lado * 84 + "px) scale(1)", opacity: 1, offset: 0.34 },
    { transform: "translate(" + lateral * 0.32 + "px, " + lado * 46 + "px) scale(.66)", opacity: 0.55, offset: 0.48 }, { transform: "translate(" + lateral * 0.15 + "px, " + lado * 20 + "px) scale(1)", opacity: 1, offset: 0.63 }, { transform: "none", opacity: 1 }], op);
}

function renderDados(e, cont) {
  const d = e ? e.datos : {};
  const mesa = el("div", "mesa-juego mesa-dados");
  if (!d.casa) {                                       // sin tirada: los huecos marcados en el fieltro
    mesa.append(fila("casa", "Casa", [], HUECO_DADO), fila("jugador", "Tú", [], HUECO_DADO));
    cont.appendChild(mesa);
    return null;
  }
  const clave = d.casa.join() + "/" + d.jugador.join(), repetido = sesion.vistas.dados === clave || reducir;
  sesion.vistas.dados = clave;
  const lados = [["casa", "Casa", d.casa, d.totalCasa], ["jugador", "Tú", d.jugador, d.totalJugador]].map(([id, nombre, valores, total]) => {
    const m = el("div", "mano lado-" + id), h = el("h3", null, nombre), f = el("div", "cartas");
    const piezas = valores.map(dado3d);
    f.append(...piezas);
    m.append(h, f);
    mesa.appendChild(m);
    return { id, m, h, piezas, valores, total, nombre };
  });
  cont.appendChild(mesa);
  const torcer = (i) => (i % 2 ? 1 : -1) * (0.55 + ((i * 37) % 10) / 22);
  const contar = (l, animar) => {
    l.h.textContent = l.nombre + " · " + l.total;
    if (animar) l.h.animate([{ transform: "scale(1.5)", color: "#fff3c9" }, { transform: "none" }], { duration: 380, easing: "ease-out" });
  };
  const cerrar = () => {
    const gana = d.totalCasa === d.totalJugador ? null : lados[d.totalCasa > d.totalJugador ? 0 : 1];
    if (gana) { gana.m.classList.add("gana"); lados.find((l) => l !== gana).m.classList.add("cede"); }
  };
  if (repetido) {
    lados.forEach((l) => { l.piezas.forEach((p, i) => posarDado(p, l.valores[i], torcer(i))); contar(l); });
    cerrar();
    return null;
  }
  const r = ritmo(), dur = 1250 * r;
  Luces.sala("accion");
  lados.forEach((l, k) => {
    const espera = k * 420 * r;
    l.piezas.forEach((p, i) => lanzarDado(p, l.valores[i], torcer(i), k === 0, espera + i * 70, dur));
    setTimeout(() => { sonar("dado"); mesa.animate([{ transform: "none" }, { transform: "translateY(3px)" }, { transform: "none" }], { duration: 130 }); }, espera + dur * 0.34);
    setTimeout(() => { Zorro.seguir(l.piezas, 160); contar(l, true); }, espera + dur * 0.86);
  });
  return esperar(420 * r + dur + 180).then(() => { cerrar(); Luces.final(e); });
}

/* ================= Tragamonedas ================= */
const CLAVES_SLOT = ["CEREZA", "LIMON", "CAMPANA", "ESTRELLA", "SIETE"];
const NOMBRES_SLOT = { CEREZA: "cereza", LIMON: "limón", CAMPANA: "campana", ESTRELLA: "estrella", SIETE: "siete" };

function prepararSimbolos() {                          // se dibujan una sola vez y luego se reutilizan con <use>
  if ($("simbolos-slot")) return;
  const s = svg("svg", { id: "simbolos-slot", width: 0, height: 0, "aria-hidden": "true", style: "position:absolute" });
  const defs = svg("defs"), tono = (id, c) => { const g = svg("linearGradient", { id, x1: 0.15, y1: 0, x2: 0.75, y2: 1 }); c.forEach(([o, k]) => g.appendChild(svg("stop", { offset: o, "stop-color": k }))); defs.appendChild(g); };
  tono("sl-rojo", [[0, "#ff7a86"], [0.45, "#d8203f"], [1, "#7d0c25"]]); tono("sl-limon", [[0, "#fff6a8"], [0.5, "#f7cf3c"], [1, "#c98b12"]]); tono("sl-oro", [[0, "#fff3c0"], [0.4, "#f0c65a"], [0.75, "#c48a25"], [1, "#8a5a12"]]); tono("sl-verde", [[0, "#8fd67a"], [1, "#256b3a"]]);
  s.appendChild(defs);
  const simbolo = (id, piezas) => { const g = svg("symbol", { id: "sl-" + id, viewBox: "0 0 64 64" }); piezas.forEach(([t, a]) => g.appendChild(svg(t, a))); s.appendChild(g); };
  const filo = { stroke: "#4a1020", "stroke-width": 1.8, "stroke-linejoin": "round" };
  simbolo("CEREZA", [["path", { d: "M40 9 C30 17 22 26 20 38 M40 9 C43 19 46 28 46 39", fill: "none", stroke: "#3f7a3a", "stroke-width": 3.4, "stroke-linecap": "round" }], ["path", { d: "M39 11 C47 2 57 4 62 8 C56 17 47 18 39 11 Z", fill: "url(#sl-verde)", stroke: "#1d4d2a", "stroke-width": 1.4 }],
    ["circle", { cx: 18, cy: 47, r: 13, fill: "url(#sl-rojo)", ...filo }], ["circle", { cx: 46, cy: 48, r: 13, fill: "url(#sl-rojo)", ...filo }], ["ellipse", { cx: 13.5, cy: 41.5, rx: 3.6, ry: 2.3, fill: "#fff", opacity: 0.75, transform: "rotate(-35 13.5 41.5)" }], ["ellipse", { cx: 41.5, cy: 42.5, rx: 3.6, ry: 2.3, fill: "#fff", opacity: 0.75, transform: "rotate(-35 41.5 42.5)" }]]);
  simbolo("LIMON", [["path", { d: "M6 40 C4 36 8 34 10 30 C16 14 36 8 48 16 C52 18 55 14 58 17 C61 20 57 23 58 27 C62 42 48 56 31 55 C21 55 16 48 11 45 C8 44 7 43 6 40 Z", fill: "url(#sl-limon)", stroke: "#8a5f08", "stroke-width": 1.8 }], ["path", { d: "M18 32 C22 22 32 17 41 19", fill: "none", stroke: "#fffbe0", "stroke-width": 3.6, "stroke-linecap": "round", opacity: 0.85 }], ["path", { d: "M49 15 C49 7 56 3 63 5 C61 12 56 16 49 15 Z", fill: "url(#sl-verde)", stroke: "#1d4d2a", "stroke-width": 1.4 }]]);
  simbolo("CAMPANA", [["circle", { cx: 32, cy: 52, r: 6, fill: "#8a5a12", stroke: "#4a2c05", "stroke-width": 1.6 }], ["path", { d: "M32 6 C35 6 36.500 8 36 11 C46 14 49 23 49 32 C49 41 52 44 57 48 H7 C12 44 15 41 15 32 C15 23 18 14 28 11 C27.500 8 29 6 32 6 Z", fill: "url(#sl-oro)", stroke: "#6a430a", "stroke-width": 1.8, "stroke-linejoin": "round" }], ["path", { d: "M22 20 C19 25 20 33 19 39", fill: "none", stroke: "#fffbe6", "stroke-width": 3.4, "stroke-linecap": "round", opacity: 0.9 }], ["path", { d: "M12 44 H52", stroke: "#8a5a12", "stroke-width": 2 }]]);
  simbolo("ESTRELLA", [["polygon", { points: estrella(32, 34, 28, 12.5, 5), fill: "url(#sl-oro)", stroke: "#6a430a", "stroke-width": 1.8, "stroke-linejoin": "round" }], ["polygon", { points: estrella(32, 34, 18, 8, 5), fill: "#fff3c0", opacity: 0.55 }]]);
  simbolo("SIETE", [["path", { d: "M10 8 H55 V19 C45 30 39 43 37 58 H20 C22 43 29 31 39 22 H20 V27 H10 Z", fill: "url(#sl-oro)", stroke: "#4a1020", "stroke-width": 1.6, "stroke-linejoin": "round" }], ["path", { d: "M14 12 H51 V18 C42 28 35.500 41 33.500 54 H25 C27 41 34 29 45 18 H16 V23 H14 Z", fill: "url(#sl-rojo)" }], ["path", { d: "M17 14.500 H46", stroke: "#ffc4ca", "stroke-width": 2, "stroke-linecap": "round" }]]);
  document.body.prepend(s);
}
function iconoSlot(clave) {
  prepararSimbolos();
  const s = svg("svg", { class: "icono-slot", viewBox: "0 0 64 64", "aria-hidden": "true" });
  s.appendChild(svg("use", { href: "#sl-" + clave }));
  return s;
}
function ponerSimbolo(nodo, clave) {
  nodo.replaceChildren(iconoSlot(clave));
  nodo.dataset.s = clave;
}
function tablaPagos(pagos) {                           // la tabla viene del backend: así no se repiten los números
  const ul = el("ul", "pagos");
  (pagos || []).forEach((p) => {
    const li = el("li");
    li.append(...p.simbolos.map(iconoSlot), el("span", null, "paga ×" + p.paga));
    li.setAttribute("aria-label", p.simbolos.map((s) => NOMBRES_SLOT[s]).join(", ") + ": paga ×" + p.paga);
    li.dataset.clave = p.simbolos.join();
    ul.appendChild(li);
  });
  return ul;
}

function renderTragamonedas(e, cont) {
  const d = e.datos;
  const maquina = el("div", "maquina");
  maquina.appendChild(Luces.marco(9, 4, 9));
  maquina.dataset.luces = "reposo";
  const ventana = el("div", "carretes");
  const nodos = [0, 1, 2].map((i) => {
    const n = el("div", "carrete");
    ventana.appendChild(n);
    n.tira = el("div", "tira");
    n.appendChild(n.tira);
    return n;
  });
  ventana.appendChild(el("span", "linea-premio"));
  maquina.appendChild(ventana);
  const palanca = el("button", "palanca");             // tirar de ella es lo mismo que el botón de jugar
  palanca.type = "button";
  palanca.setAttribute("aria-label", "Tirar de la palanca");
  palanca.append(el("i", "palanca-vara"), el("i", "palanca-bola"));
  palanca.addEventListener("click", jugar);
  maquina.appendChild(palanca);
  cont.append(maquina, tablaPagos(d.pagos));

  const alAzar = (no) => { const c = CLAVES_SLOT.filter((x) => x !== no); return c[Math.floor(Math.random() * c.length)]; };   // solo adorno
  const celda = (s) => { const x = el("span", "simbolo"); ponerSimbolo(x, s); return x; };
  const final = d.carretes || ["CEREZA", "SIETE", "CAMPANA"];
  const clave = final.join(), antes = sesion.vistas.tiras;       // lo que se veía en la tirada anterior
  const vecinos = antes && antes.clave === clave ? antes.vecinos : final.map((s) => [alAzar(s), alAzar(s)]);
  sesion.vistas.tiras = { clave, final, vecinos };
  const quieto = (n, i) => { n.tira.getAnimations().forEach((a) => a.cancel()); n.tira.replaceChildren(celda(vecinos[i][0]), celda(final[i]), celda(vecinos[i][1])); n.tira.children[1].classList.add("centro"); };
  nodos.forEach(quieto);
  if (!d.carretes) return null;                        // aún no se ha girado

  const repetido = sesion.vistas.carretes === clave;
  sesion.vistas.carretes = clave;
  const gana = !!(e.resultado && e.resultado.tipo === "GANA"), trio = final[0] === final[1] && final[1] === final[2];
  const cerrar = (animar) => {
    nodos.forEach((n, i) => { n.setAttribute("role", "img"); n.setAttribute("aria-label", NOMBRES_SLOT[final[i]]); });
    const cerezas = final.filter((s) => s === "CEREZA").length >= 2;
    nodos.forEach((n, i) => n.classList.toggle("premiado", trio || (!trio && cerezas && final[i] === "CEREZA")));
    maquina.classList.toggle("gana", gana || trio);
    maquina.dataset.luces = trio ? "premio" : cerezas ? "gira" : "reposo";
    const fila = cont.querySelector('.pagos [data-clave="' + (trio ? clave : cerezas ? "CEREZA,CEREZA" : "") + '"]');
    if (fila) fila.classList.add("tocada");
    if (animar) { Luces.final(e); if (!trio) setTimeout(() => { maquina.dataset.luces = "reposo"; }, 2400); }
  };
  if (repetido || reducir) { cerrar(false); return null; }

  palanca.classList.add("baja");
  maquina.dataset.luces = "gira";
  Luces.sala("accion");
  const r = ritmo(), suspenso = final[0] === final[1];  // solo hay suspenso si de verdad salieron dos iguales
  const tictac = setInterval(() => sonar("giro"), 90);
  return Promise.all(nodos.map((n, i) => {
    const tension = suspenso && i === 2;
    const total = 15 + i * 8 + (tension ? 12 : 0);     // cuántos símbolos pasan antes de parar
    const dur = (1250 + i * 520) * r + (tension ? 2100 : 0);
    const lista = [celda(alAzar()), celda(vecinos[i][0]), celda(final[i]), celda(vecinos[i][1])];
    for (let k = 0; k < total - 4; k++) lista.push(celda(alAzar()));
    const v = antes || { final: final.map(() => alAzar()), vecinos };   // arranca desde los símbolos que ya estaban
    lista.push(celda(alAzar()), celda(v.vecinos[i][0]), celda(v.final[i]), celda(v.vecinos[i][1]), celda(alAzar()));
    n.tira.replaceChildren(...lista);
    const y = (k) => "translateY(calc(var(--sh) * " + k.toFixed(3) + "))", base = -1;     // la tira lleva un símbolo de más arriba
    const desde = base - total, anticipo = 230 * r / dur;
    n.classList.add("girando");
    // se echa atrás, arranca de golpe, corre y frena pasándose un poco antes de encajar
    const freno = tension ? 0.4 : 0.66;
    n.tira.animate([
      { transform: y(desde), easing: "ease-out" },
      { transform: y(desde - 0.2), offset: anticipo, easing: "cubic-bezier(.5, 0, .9, .7)" },
      { transform: y(desde + total * 0.12), offset: anticipo + (freno - anticipo) * 0.22, easing: "linear" },
      { transform: y(desde + total * (tension ? 0.7 : 0.8)), offset: freno, easing: tension ? "cubic-bezier(.1, .62, .3, 1)" : "cubic-bezier(.25, .6, .5, 1)" },
      { transform: y(base + 0.15), offset: tension ? 0.955 : 0.91, easing: "ease-in-out" },
      { transform: y(base) }], { duration: dur, fill: "forwards" });
    setTimeout(() => n.classList.add("frena"), dur * freno);
    if (tension) setTimeout(() => { n.classList.add("tension"); maquina.dataset.luces = "tension"; Luces.sala("tension"); sonar("tension"); }, dur * freno * 0.9);
    return esperar(dur).then(() => {
      quieto(n, i);
      n.classList.remove("tension", "girando", "frena");
      n.classList.add("para");
      sonar("parada");
      if (suspenso && i === 1) nodos.slice(0, 2).forEach((x) => x.classList.add("iguales"));
    });
  })).then(() => { clearInterval(tictac); nodos.forEach((x) => x.classList.remove("iguales")); cerrar(true); return esperar(trio ? 650 : 150); });
}

/* ================= Ruleta de premios ================= */
function montarRuleta(rueda, casillas) {
  const caja = el("div", "rueda premios");
  const paso = 360 / casillas;
  for (let i = 0; i < casillas; i++) {                 // clavijas entre casilla y casilla: las que golpean la lengüeta
    const [x, y] = puntoRueda(i * paso - paso / 2, 94);
    rueda.appendChild(svg("circle", { cx: x, cy: y, r: 2.1, class: "clavija" }));
  }
  const lengueta = el("div", "lengueta");
  const s = svg("svg", { viewBox: "0 0 40 60", "aria-hidden": "true" });
  s.append(svg("path", { d: "M20 58 C10 40 5 30 5 19 A15 15 0 0 1 35 19 C35 30 30 40 20 58 Z", class: "lengueta-hoja" }), svg("circle", { cx: 20, cy: 18, r: 6, class: "lengueta-eje" }));
  lengueta.appendChild(s);
  caja.append(Luces.aro(32, 46.6), rueda, el("span", "rueda-brillo"), lengueta);
  caja.dataset.luces = "reposo";
  caja.lengueta = lengueta;
  return caja;
}

function renderRuleta(e, cont) {
  const d = e.datos, n = d.casillas.length, paso = 360 / n;
  const rueda = crearRueda(d.casillas.map((c) => ({ etiqueta: c.etiqueta, clase: claseCasilla(c.porcentaje) })));
  const caja = montarRuleta(rueda, n);
  cont.append(caja, leyendaRueda(d.casillas));
  if (d.casilla === undefined) { reposarRueda(rueda); return null; }   // aún no se ha girado

  const inicio = anguloReposo();
  const azar = reducir ? 0 : (Math.random() - 0.5) * paso * 0.56;      // solo visual: cae en cualquier punto de la casilla
  const falta = (((-d.casilla * paso - inicio) % 360) + 360) % 360, destino = inicio + 360 * 6 + falta + azar;
  const poner = (a) => { rueda.style.transform = "rotate(" + a.toFixed(3) + "deg)"; };
  const gano = d.casillas[d.casilla].porcentaje > 100;
  const marcar = () => {
    rueda.classList.add("decidida");
    rueda.querySelectorAll("path.casilla")[d.casilla].classList.add("salio");
    rueda.querySelectorAll(".casilla-texto")[d.casilla].classList.add("salio");
    caja.dataset.luces = gano ? "premio" : d.casillas[d.casilla].porcentaje === 0 ? "apaga" : "reposo";
  };
  const repetido = sesion.vistas.ruleta === d.casilla;
  sesion.vistas.ruleta = d.casilla;
  if (repetido || reducir) { poner(destino); marcar(); return null; }

  // La velocidad: un tirón hacia atrás, acelera, y frena muy despacio. Se suma en una tabla para saber el ángulo en cada instante.
  const N = 400, tabla = [0];
  for (let i = 1; i <= N; i++) { const q = i / N; tabla.push(tabla[i - 1] + Math.min(1, q / 0.09) * Math.pow(1 - q, 2.15)); }
  const avance = (q) => { const x = Math.min(1, Math.max(0, q)) * N, i = Math.min(N - 1, Math.floor(x)); return (tabla[i] + (tabla[i + 1] - tabla[i]) * (x - i)) / tabla[N]; };
  const dur = giroMs() + 500, toma = 420 * ritmo(), atras = 16;
  let clavijas = Math.floor((inicio + paso / 2) / paso), golpe = 0, sono = 0, antes = 0, fase = "";
  const fases = (f) => { if (f !== fase) { fase = f; caja.dataset.luces = f; Luces.sala(f === "tension" ? "tension" : "accion"); } };
  fases("gira");
  Zorro.seguirGiro(caja, dur);
  return reproducir(caja, dur, (t) => {
    const q = (t - toma) / (dur - toma);
    const a = t < toma ? inicio - atras * suave(t / toma) : inicio - atras + (destino - inicio + atras) * avance(q);
    poner(a);
    if (q > 0.72) fases("tension"); else if (q > 0.42) fases("lento");
    const pasadas = Math.floor((a + paso / 2) / paso), dt = t - antes;
    antes = t;
    golpe *= Math.exp(-dt / 55);                       // la lengüeta vuelve a su sitio como un muelle
    if (pasadas !== clavijas) {
      clavijas = pasadas;
      golpe = 1;
      if (t - sono > 48) { sono = t; sonar("clavija", { fuerza: Math.min(1, 0.35 + q) }); }
    }
    caja.lengueta.style.transform = "rotate(" + (-26 * golpe).toFixed(1) + "deg)";
  }).then(() => { caja.lengueta.style.transform = ""; marcar(); Luces.final(e); sonar(gano ? "hito" : "parada"); return esperar(gano ? 700 : 350); });
}

/* ================= Carreras ================= */
const PELAJES = { rojo: ["#8a4b2a", "#3b1a10"], azul: ["#4a3530", "#1a100f"], verde: ["#b7b2b4", "#5f5a66"], morado: ["#d9a35c", "#f3e2bd"] };
const SEDAS = { rojo: "#e8344f", azul: "#3f82ff", verde: "#2fb565", morado: "#9a5cf0" };

// Un caballo con su jinete. galopar(fase, fuerza) mueve patas, cuerpo y cola; fuerza 0 = parado.
function crearCaballo(color) {
  const [pelo, crin] = PELAJES[color] || PELAJES.rojo, seda = SEDAS[color] || "#dcb55c";
  const nodo = el("span", "caballo " + color);
  nodo.setAttribute("aria-hidden", "true");
  const s = svg("svg", { viewBox: "0 0 134 96" });
  const cuerpo = svg("g"), patas = [];
  const pata = (padre, x, y, delantera, desfase, lejos) => {
    const arriba = svg("g"), abajo = svg("g"), c = lejos ? "color-mix(in srgb, " + pelo + " 62%, #140a12)" : pelo;
    arriba.appendChild(svg("path", { d: delantera ? "M-5 -5 L5 -5 L3 17 L-2.500 17 Z" : "M-8 -7 L7 -6 L3.500 16 L-2.500 17 Z", fill: c }));
    abajo.append(svg("path", { d: "M-2.500 -1 L3 -1 L2 15 L-2 15 Z", fill: c }), svg("path", { d: "M-2.800 14 L3 14 L4.500 20 L-3 20 Z", fill: "#1a100f" }));
    arriba.appendChild(abajo);
    padre.appendChild(arriba);
    patas.push({ arriba, abajo, x, y, delantera, desfase });
  };
  pata(cuerpo, 88, 56, true, 2.75, true);
  pata(cuerpo, 40, 55, false, 0.55, true);
  const cola = svg("path", { fill: crin });
  cuerpo.appendChild(cola);
  cuerpo.appendChild(svg("path", { d: "M29 46 C31 37 44 34 58 37 C70 39 80 36 87 29 L99 14 C101 11 103 10 105 9 L106 3 L110 9 C115 11 120 18 125 25 C127 29 124 33 119 31 L111 28 C107 35 104 43 100 52 C96 60 87 63 78 61 C67 59 57 63 46 63 C35 63 27 56 29 46 Z", fill: pelo }));
  cuerpo.appendChild(svg("path", { d: "M35 44 C46 38 60 42 74 43", fill: "none", stroke: "#fff", "stroke-width": 3, opacity: 0.16, "stroke-linecap": "round" }));
  const melena = svg("path", { fill: crin });
  cuerpo.append(melena, svg("circle", { cx: 113, cy: 17, r: 1.700, fill: "#0e0709" }), svg("path", { d: "M104 24 L122 30 M107 12 L112 27", stroke: "#2a1210", "stroke-width": 1.5, fill: "none" }));
  pata(cuerpo, 93, 57, true, 3.25, false);
  pata(cuerpo, 45, 56, false, 0, false);
  cuerpo.append(svg("path", { d: "M55 36 L74 38 L72 54 L54 52 Z", fill: seda, stroke: "#fff3c9", "stroke-width": 1.4 }));
  const jinete = svg("g");
  jinete.append(svg("path", { d: "M62 37 L74 34 L78 46 L72 51", fill: "none", stroke: "#f5ecd9", "stroke-width": 6, "stroke-linejoin": "round", "stroke-linecap": "round" }), svg("path", { d: "M70 51 h8", stroke: "#1a100f", "stroke-width": 4, "stroke-linecap": "round" }),
    svg("path", { d: "M56 34 C56 24 68 15 82 16 L87 24 C79 25 73 30 70 37 C64 39 58 38 56 34 Z", fill: seda }), svg("path", { d: "M79 20 L90 29 L98 26", fill: "none", stroke: seda, "stroke-width": 5, "stroke-linecap": "round", "stroke-linejoin": "round" }), svg("path", { d: "M97 26 L113 24", stroke: "#2a1210", "stroke-width": 1.3 }),
    svg("circle", { cx: 88, cy: 13, r: 5.2, fill: "#f0c9a4" }), svg("path", { d: "M81 12 C81 4 94 3 95 11 L100 12.500 L81 13.500 Z", fill: seda, stroke: "#fff3c9", "stroke-width": 0.9 }));
  cuerpo.appendChild(jinete);
  s.appendChild(cuerpo);
  nodo.appendChild(s);
  function galopar(f, k) {
    patas.forEach((p) => {
      const a = f + p.desfase, giro = (p.delantera ? 40 : 36) * Math.cos(a) * k - (p.delantera ? 6 : -4) * k, dobla = (p.delantera ? 74 : 58) * Math.max(0, Math.sin(a)) * k;
      p.arriba.setAttribute("transform", "translate(" + p.x + " " + p.y + ") rotate(" + giro.toFixed(1) + ")");
      p.abajo.setAttribute("transform", "translate(0 16) rotate(" + dobla.toFixed(1) + ")");
    });
    const sube = -4 * Math.sin(f + 0.8) * k, cabecea = 4.5 * Math.sin(f + 2) * k, ola = Math.sin(f * 1.0 + 1) * (2 + 5 * k);
    cuerpo.setAttribute("transform", "translate(0 " + sube.toFixed(1) + ") rotate(" + cabecea.toFixed(1) + " 62 50)");
    jinete.setAttribute("transform", "translate(0 " + (2.4 * Math.sin(f + 2.4) * k).toFixed(1) + ")");
    const e1 = 14 * k;                                 // con velocidad, la cola y la crin se estiran hacia atrás
    cola.setAttribute("d", "M31 42 C" + (22 - e1 * 0.4) + " " + (40 - e1 * 0.5) + " " + (16 - e1) + " " + (48 - e1 + ola) + " " + (14 - e1) + " " + (66 - e1 * 1.6 + ola) + " C" + (22 - e1 * 0.5) + " " + (62 - e1 + ola) + " " + (26 - e1 * 0.2) + " " + (56 - e1 * 0.4) + " 32 52 Z");
    melena.setAttribute("d", "M105 8 C98 9 92 " + (17 - ola * 0.3).toFixed(1) + " " + (84 - e1 * 0.5).toFixed(1) + " " + (24 + ola * 0.4).toFixed(1) + " C" + (87 - e1 * 0.3).toFixed(1) + " 27 84 31 82 35 C92 32 102 20 107 11 Z");
  }
  galopar(0.4, 0);
  nodo.galopar = galopar;
  return nodo;
}

function renderCarreras(e, cont) {
  const d = e.datos;
  const pista = el("div", "pista"), carriles = {};
  d.caballos.forEach((nombre, i) => {
    const carril = el("div", "carril " + nombre);
    const etiqueta = nombre.charAt(0).toUpperCase() + nombre.slice(1);
    carril.appendChild(el("span", "carril-nombre " + nombre, (d.elegido === nombre ? "★ " : "") + etiqueta));
    const via = el("div", "via"), caballo = crearCaballo(nombre);
    via.append(el("span", "suelo"), el("span", "meta"), caballo);
    carril.appendChild(via);
    if (d.elegido === nombre) carril.classList.add("elegido");
    pista.appendChild(carril);
    carriles[nombre] = { carril, via, caballo, fase: i * 1.7 };
  });
  cont.appendChild(pista);
  const todos = d.caballos.map((n) => carriles[n]);
  if (!d.pasos) return null;                           // aún no se ha elegido caballo

  // La carrera ya está decidida en el servidor: aquí solo se reproduce, sin saltos entre un instante y el siguiente.
  const tope = Math.max(...d.pasos.flat()), n = d.pasos.length;
  const p = (k, i) => (k < 0 ? 0 : d.pasos[Math.min(k, n - 1)][i] / tope);
  const donde = (u, i) => {                            // curva suave que pasa por cada posición real
    const k = Math.min(n - 1, Math.floor(u)), t = u - k, a = p(k - 1, i), b = p(k, i), m0 = (b - p(k - 2, i)) / 2, m1 = (p(k + 1, i) - a) / 2;
    if (u >= n) return p(n - 1, i);
    const t2 = t * t, t3 = t2 * t;
    return Math.max(0, Math.min(1, (2 * t3 - 3 * t2 + 1) * a + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * b + (t3 - t2) * m1));
  };
  const poner = (c, x) => c.caballo.style.setProperty("--p", x.toFixed(4));
  const cerrar = () => { carriles[d.ganador].carril.classList.add("ganador"); pista.classList.add("decidida"); };
  const clave = n + d.ganador, repetido = sesion.vistas.carrera === clave;
  sesion.vistas.carrera = clave;
  if (repetido || reducir) {
    todos.forEach((c, i) => { poner(c, p(n - 1, i)); c.caballo.galopar(0.9, 0); });
    cerrar();
    return null;
  }

  const escena = document.querySelector(".lugar .escena"), porPaso = 270 * ritmo(), salida = 650 * ritmo();
  Luces.sala("accion");
  pista.classList.add("corre");
  sonar("bip");
  let u = 0, antes = 0, casco = 0, polvo = 0, foto = false, tenso = false;
  const vel = todos.map(() => 0), pos = todos.map(() => 0);
  // al final va un poco a cámara lenta
  const lento = (x) => (x > n - 1.6 ? 0.5 : 1);
  let total = salida;
  for (let x = 0; x < n; x += 0.02) total += (0.02 * porPaso) / lento(x);
  return reproducir(pista, total + 900, (t) => {
    const dt = Math.min(60, t - antes);
    antes = t;
    if (t > salida && u < n) u = Math.min(n, u + (dt / porPaso) * lento(u));
    if (t >= total) u = n;
    if (!tenso && u > n - 4) { tenso = true; Luces.sala("tension"); }
    todos.forEach((c, i) => {
      const x = donde(u, i), v = dt > 0 ? (x - pos[i]) / dt : 0;
      pos[i] = x;
      const corre = t < salida ? 0 : u >= n ? Math.max(0, 1 - (t - total) / 800) : 1;
      vel[i] += (v * 9000 - vel[i]) * 0.08;
      c.fase += dt * (0.0085 + 0.0075 * Math.min(1.5, vel[i])) * (corre ? 0.35 + 0.65 * corre : 0.12) * (u > n - 1.6 && u < n ? 0.6 : 1);
      poner(c, x);
      c.caballo.galopar(c.fase, t < salida ? 0.1 : 0.25 + 0.75 * corre);
      c.via.style.setProperty("--suelo", (-u * 46).toFixed(1) + "px");
    });
    if (escena) escena.style.transform = "scale(1.07) translateX(" + (-u / n * 3.2).toFixed(2) + "%)";
    if (t > salida && u < n) {
      if (t - casco > 135) { casco = t; sonar("casco"); }
      if (t - polvo > 70) { polvo = t; const c = todos[Math.floor(Math.random() * todos.length)]; levantarPolvo(c); }
    }
    if (u >= n && !foto) { foto = true; sonar("foto"); const f = el("span", "fogonazo"); pista.appendChild(f); setTimeout(() => f.remove(), 700); cerrar(); }
  }).then(() => { if (escena) { escena.style.transition = "transform 1.2s ease-out"; escena.style.transform = ""; setTimeout(() => { escena.style.transition = ""; }, 1300); } pista.classList.remove("corre"); Luces.final(e); });
}
function levantarPolvo(c) {
  const g = el("i", "polvo"), x = c.caballo.offsetLeft + 14 + Math.random() * 26;
  g.style.left = x + "px";
  c.via.appendChild(g);
  g.animate([{ transform: "scale(.4)", opacity: 0.75 }, { transform: "translate(" + (-34 - Math.random() * 30) + "px, " + (-8 - Math.random() * 12) + "px) scale(" + (1.5 + Math.random()) + ")", opacity: 0 }], { duration: 620, easing: "ease-out" }).onfinish = () => g.remove();
}

/* ================= Cohete ================= */
// k = crecimiento por segundo: multiplicador = e^(k·t). El SVG lleva los ejes, la curva y la nave; el lienzo, estrellas, humo y chispas.
function crearGraficoCohete(k) {
  const W = 320, H = 180, X0 = 34, X1 = 310, Y0 = 152, Y1 = 14;
  const caja = el("div", "cohete-grafico"), lienzo = el("canvas"), g2 = lienzo.getContext("2d");
  const s = svg("svg", { viewBox: "0 0 " + W + " " + H, role: "img", "aria-label": "Gráfico del cohete" });
  const idR = idUnico("curva"), relleno = svg("linearGradient", { id: idR, x1: 0, y1: 0, x2: 0, y2: 1 });
  relleno.append(svg("stop", { offset: 0, "stop-color": "#ffd98a", "stop-opacity": 0.42 }), svg("stop", { offset: 1, "stop-color": "#ffd98a", "stop-opacity": 0 }));
  const defs = svg("defs");
  defs.appendChild(relleno);
  const guias = svg("g"), area = svg("polygon", { fill: "url(#" + idR + ")" });
  const futuro = svg("polyline", { class: "cohete-futuro", fill: "none" }), halo = svg("polyline", { class: "cohete-curva halo", fill: "none" }), curva = svg("polyline", { class: "cohete-curva", fill: "none" });
  const base = svg("g", { class: "plataforma" });
  base.append(svg("path", { d: "M" + (X0 - 6) + " " + Y0 + " h30 l4 7 h-38 Z" }), svg("path", { d: "M" + (X0 - 4) + " " + Y0 + " V112 h5 V" + Y0 + " M" + (X0 - 4) + " 120 h13 M" + (X0 - 4) + " 134 h13", class: "torre-lanzamiento" }));
  const fantasma = svg("polygon", { class: "explosion fantasma" }), marca = svg("polygon", { class: "explosion" });
  const nave = svg("g", { class: "nave" });
  const llama = svg("g");
  llama.append(svg("path", { d: "M-13 -4.500 C-24 -5 -32 -2 -42 0 C-32 2 -24 5 -13 4.500 Z", class: "nave-llama" }), svg("path", { d: "M-13 -2.500 C-20 -2.500 -24 -1 -29 0 C-24 1 -20 2.500 -13 2.500 Z", fill: "#fffbe0" }));
  nave.append(llama, svg("path", { d: "M-5 -6 L-17 -14 L-13 -4 Z M-5 6 L-17 14 L-13 4 Z", class: "nave-aleta" }), svg("path", { d: "M-15 -3.500 h4 v7 h-4 Z", fill: "#5a4a66" }),
    svg("path", { d: "M20 0 C12 -8.500 -2 -8 -12 -5 L-12 5 C-2 8 12 8.500 20 0 Z", class: "nave-cuerpo" }), svg("path", { d: "M20 0 C16.500 -3.800 13 -5.600 9.500 -6.400 C11.500 -2 11.500 2 9.500 6.400 C13 5.600 16.500 3.800 20 0 Z", class: "nave-aleta" }),
    svg("circle", { cx: 2.500, cy: 0, r: 3.600, fill: "#dcb55c" }), svg("circle", { cx: 2.500, cy: 0, r: 2.500, fill: "#2b4f9e" }), svg("circle", { cx: 1.600, cy: -0.900, r: 0.800, fill: "#dff1ff" }), svg("path", { d: "M-10 -4.200 C-2 -6.600 8 -6.600 13 -4.400", fill: "none", stroke: "#fff", "stroke-width": 1.2, opacity: 0.5 }));
  s.append(defs, guias, svg("path", { d: "M" + X0 + " " + Y1 + " V" + Y0 + " H" + X1, class: "cohete-ejes", fill: "none" }), area, futuro, halo, curva, base, fantasma, marca, nave);
  caja.append(lienzo, s);

  /* ---------- partículas ---------- */
  const est = Array.from({ length: 110 }, () => ({ x: Math.random() * W, y: Math.random() * H, z: 0.25 + Math.random() * 0.9 }));
  let chispas = [], anillos = [], modo = "espera", punto = { x: X0 + 9, y: Y0 - 15, a: -90, m: 1, t: -9 }, corriendo = false, ultimo = 0, destello = 0;
  const TONOS = [[1, [10, 12, 42]], [2, [34, 20, 78]], [5, [88, 26, 92]], [12, [150, 52, 62]], [40, [190, 120, 40]]];   // el cielo cambia según sube
  function cielo(m) {
    let i = 0;
    while (i < TONOS.length - 2 && m > TONOS[i + 1][0]) i++;
    const f = suave(Math.log(m / TONOS[i][0]) / Math.log(TONOS[i + 1][0] / TONOS[i][0]));
    return TONOS[i][1].map((v, j) => Math.round(v + (TONOS[i + 1][1][j] - v) * f));
  }
  function soltar(n, hacer) { for (let i = 0; i < n && chispas.length < 340; i++) chispas.push(hacer()); }
  function cuadro(ahora) {
    if (!caja.isConnected) { corriendo = false; return; }
    const dt = Math.min(0.05, (ahora - ultimo) / 1000 || 0.016);
    ultimo = ahora;
    dibujarLienzo(dt);
    if (reducir) { corriendo = false; return; }
    requestAnimationFrame(cuadro);
  }
  function dibujarLienzo(dt) {
    const esc = (caja.clientWidth || 520) / W, dpr = Math.min(2, devicePixelRatio || 1), an = Math.round(W * esc * dpr), al = Math.round(H * esc * dpr);
    if (lienzo.width !== an || lienzo.height !== al) { lienzo.width = an; lienzo.height = al; }
    g2.setTransform(esc * dpr, 0, 0, esc * dpr, 0, 0);
    const [r, g, b] = cielo(punto.m), fondo = g2.createLinearGradient(0, 0, 0, H);
    fondo.addColorStop(0, "rgba(" + (r >> 1) + "," + (g >> 1) + "," + (b >> 1) + ",.82)");
    fondo.addColorStop(1, "rgba(" + r + "," + g + "," + b + ",.72)");
    g2.globalCompositeOperation = "source-over";
    g2.clearRect(0, 0, W, H);
    g2.fillStyle = fondo;
    g2.fillRect(0, 0, W, H);
    // estrellas: pasan de largo en sentido contrario al vuelo, más rápido y más alargadas cuanto más sube
    const vuela = modo === "vuela", v = vuela ? 26 + 62 * Math.log(punto.m + 0.25) : modo === "espera" ? 1.5 : 7, rad = punto.a * Math.PI / 180, ux = vuela ? -Math.cos(rad) : -0.8, uy = vuela ? -Math.sin(rad) * 0.9 : 0.3;
    est.forEach((e) => {
      e.x += ux * v * e.z * dt; e.y += uy * v * e.z * dt;
      if (e.x < -6) { e.x = W + 4; e.y = Math.random() * H; } if (e.y > H + 6) { e.y = -4; e.x = Math.random() * W; }
      g2.strokeStyle = "rgba(255,246,223," + (0.25 + e.z * 0.55).toFixed(2) + ")";
      g2.lineWidth = e.z * 0.85; g2.lineCap = "round";
      g2.beginPath(); g2.moveTo(e.x, e.y); g2.lineTo(e.x - ux * (0.3 + v * e.z * 0.055), e.y - uy * (0.3 + v * e.z * 0.055)); g2.stroke();
    });
    // la cola del motor
    const motorEncendido = vuela || (modo === "espera" && punto.t > -1.1);
    const cx = punto.x - Math.cos(rad) * 15 * ESCALA, cy = punto.y - Math.sin(rad) * 15 * ESCALA;
    if (motorEncendido && !reducir) {
      soltar(vuela ? 3 : 2, () => { const a = rad + Math.PI + (Math.random() - 0.5) * (vuela ? 0.5 : 1.6), q = 26 + Math.random() * 46; return { x: cx, y: cy, vx: Math.cos(a) * q, vy: Math.sin(a) * q, r: 1.6 + Math.random() * 2.2, vida: 0.34 + Math.random() * 0.22, max: 0.56, tipo: "fuego" }; });
      soltar(1, () => { const a = rad + Math.PI + (Math.random() - 0.5) * (vuela ? 0.7 : 2.4), q = 12 + Math.random() * 22; return { x: cx, y: cy, vx: Math.cos(a) * q + ux * v * 0.35, vy: Math.sin(a) * q + (vuela ? uy * v * 0.3 : 0), r: 2.2 + Math.random() * 2, vida: 1.1, max: 1.1, tipo: "humo" }; });
    }
    chispas = chispas.filter((c) => (c.vida -= dt) > 0);
    chispas.filter((c) => c.tipo === "humo").forEach((c) => {
      c.x += c.vx * dt; c.y += c.vy * dt; c.vx *= 0.97; c.vy *= 0.97; if (!vuela && c.y > Y0 + 2) { c.y = Y0 + 2; c.vy = 0; c.vx *= 1.02; }
      const f = c.vida / c.max;
      g2.fillStyle = "rgba(" + (c.brasa ? (f > 0.6 ? "255,150,64," : "120,62,74,") : "226,214,232,") + ((c.brasa ? 0.3 : 0.2) * f).toFixed(3) + ")";
      g2.beginPath(); g2.arc(c.x, c.y, c.r * (1 + (1 - f) * 2.6), 0, 7); g2.fill();
    });
    g2.globalCompositeOperation = "lighter";
    if (motorEncendido || modo === "cobrado") {        // el resplandor de la nave ilumina lo que la rodea
      const r2 = modo === "cobrado" ? 46 : 34 + Math.random() * 5 + Math.min(18, Math.log(punto.m) * 8), luz = g2.createRadialGradient(cx, cy, 1, cx, cy, r2);
      luz.addColorStop(0, modo === "cobrado" ? "rgba(255,226,140,.5)" : "rgba(255,190,100,.5)"); luz.addColorStop(1, "rgba(255,150,60,0)");
      g2.fillStyle = luz; g2.fillRect(cx - r2, cy - r2, r2 * 2, r2 * 2);
    }
    chispas.filter((c) => c.tipo !== "humo").forEach((c) => {
      c.x += c.vx * dt; c.y += c.vy * dt;
      if (c.tipo === "chispa") { c.vy += 62 * dt; c.vx *= 0.985; }
      const f = c.vida / c.max;
      g2.fillStyle = c.tipo === "moneda" ? "rgba(255,216,110," + f.toFixed(2) + ")" : f > 0.66 ? "rgba(255,244,200," + (f * 0.8).toFixed(2) + ")" : f > 0.33 ? "rgba(255,168,60," + (f * 0.9).toFixed(2) + ")" : "rgba(220,60,50," + f.toFixed(2) + ")";
      g2.beginPath(); g2.arc(c.x, c.y, c.r * (0.35 + f * 0.65), 0, 7); g2.fill();
    });
    anillos = anillos.filter((a) => (a.t += dt) < a.dur);
    anillos.filter((a) => a.t > 0).forEach((a) => {
      const f = a.t / a.dur;
      g2.strokeStyle = "rgba(" + a.color + "," + (1 - f).toFixed(2) + ")"; g2.lineWidth = 3.4 * (1 - f) + 0.3;
      g2.beginPath(); g2.arc(a.x, a.y, 4 + a.r * (1 - Math.pow(1 - f, 3)), 0, 7); g2.stroke();
    });
    if (destello > 0) { g2.fillStyle = "rgba(255,240,214," + Math.min(0.9, destello).toFixed(2) + ")"; g2.fillRect(0, 0, W, H); destello -= dt * 3.2; }
  }
  const ESCALA = 0.92;
  const arrancar = () => { if (!corriendo) { corriendo = true; ultimo = performance.now(); requestAnimationFrame(cuadro); } };

  function colocarNave(x, y, ang, encendida) {
    nave.setAttribute("transform", "translate(" + x.toFixed(2) + " " + y.toFixed(2) + ") rotate(" + ang.toFixed(1) + ") scale(" + ESCALA + ")");
    llama.setAttribute("transform", "scale(" + (encendida ? (0.72 + Math.random() * 0.5).toFixed(2) : 0) + " " + (encendida ? (0.85 + Math.random() * 0.25).toFixed(2) : 0) + ")");
  }

  // t: segundos desde el despegue. o: { caidaT (si ya se sabe), estallo, cobrado }
  function pintar(t, o) {
    const tAhora = Math.max(t, 0), tCaida = o.caidaT || 0, extension = Math.max(tAhora, tCaida);
    const tMax = Math.max(6, extension * 1.12);                        // los ejes se "alejan" al subir
    const mMax = Math.max(2, Math.exp(k * extension) * 1.12);
    const px = (tt) => X0 + ((X1 - X0) * tt) / tMax, py = (m) => Y0 - ((Y0 - Y1) * (m - 1)) / (mMax - 1);
    const tramo = (desde, hasta) => {
      const pts = [];
      for (let i = 0; i <= 60; i++) { const tt = desde + ((hasta - desde) * i) / 60; pts.push(px(tt).toFixed(1) + "," + py(Math.exp(k * tt)).toFixed(1)); }
      return pts.join(" ");
    };
    guias.replaceChildren();
    [1.5, 2, 3, 5, 10, 20, 50, 100].filter((m) => m < mMax).forEach((m) => {
      guias.appendChild(svg("line", { x1: X0, x2: X1, y1: py(m).toFixed(1), y2: py(m).toFixed(1), class: "cohete-guia" }));
      const txt = svg("text", { x: X0 - 4, y: (py(m) + 3).toFixed(1), "text-anchor": "end", class: "cohete-eje-texto" });
      txt.textContent = "×" + m;
      guias.appendChild(txt);
    });
    const puntos = tramo(0, tAhora);
    curva.setAttribute("points", puntos);
    halo.setAttribute("points", puntos);
    area.setAttribute("points", puntos + " " + px(tAhora).toFixed(1) + "," + Y0 + " " + X0 + "," + Y0);
    futuro.setAttribute("points", tCaida > tAhora ? tramo(tAhora, tCaida) : "");
    let x = px(tAhora), y = py(Math.exp(k * tAhora));
    const dx = (X1 - X0) / tMax, dy = (-(Y0 - Y1) * k * Math.exp(k * tAhora)) / (mMax - 1);
    let ang = (Math.atan2(dy, dx) * 180) / Math.PI;
    if (!o.estallo && !o.cobrado && t < 1) {                           // sale de pie de la plataforma y se inclina hacia la curva
      const f = suave(t), salto = Math.sin(Math.max(0, Math.min(1, t)) * Math.PI) * 16;
      x = X0 + 9 + (x - X0 - 9) * f; y = Y0 - 15 + (y - Y0 + 15) * f - salto; ang = -90 + (ang + 90) * f;
    }
    base.style.opacity = o.estallo || o.cobrado ? 0 : String(1 - suave((t - 0.9) / 1.4));
    const nuevo = o.estallo ? "estallo" : o.cobrado ? "cobrado" : t < 0 ? "espera" : "vuela";
    punto = { x, y, a: ang, m: Math.exp(k * tAhora), t };
    modo = nuevo;
    nave.style.display = o.estallo ? "none" : "";
    marca.setAttribute("points", o.estallo ? estrella(x, y, 13, 6, 8) : "");
    fantasma.setAttribute("points", tCaida > tAhora && !o.estallo ? estrella(px(tCaida), py(Math.exp(k * tCaida)), 9, 4, 8) : "");   // tras cobrar: dónde habría explotado
    if (!o.estallo) { const tiembla = nuevo === "vuela" && !reducir ? Math.min(0.9, 0.25 * Math.log(punto.m + 1)) : t < 0 && t > -1.1 && !reducir ? 0.5 : 0; colocarNave(x + (Math.random() - 0.5) * tiembla, y + (Math.random() - 0.5) * tiembla, ang, nuevo === "vuela" || (t < 0 && t > -0.5)); }
    arrancar();
  }

  function estallar() {
    const { x, y } = punto;
    destello = 1;
    soltar(95, () => { const a = Math.random() * 6.28, q = 30 + Math.random() * 150; return { x, y, vx: Math.cos(a) * q, vy: Math.sin(a) * q - 26, r: 0.9 + Math.random() * 2.3, vida: 0.7 + Math.random() * 0.9, max: 1.6, tipo: "chispa" }; });
    soltar(34, () => { const a = Math.random() * 6.28, q = 8 + Math.random() * 44; return { x, y, vx: Math.cos(a) * q, vy: Math.sin(a) * q - 8, r: 5 + Math.random() * 6, vida: 1 + Math.random() * 0.9, max: 1.9, tipo: "humo", brasa: true }; });
    anillos.push({ x, y, r: 130, t: 0, dur: 0.85, color: "255,214,150" }, { x, y, r: 74, t: -0.08, dur: 0.7, color: "255,112,136" });
    marca.animate([{ transform: "scale(3.4) rotate(50deg)", opacity: 0 }, { transform: "scale(1.7) rotate(12deg)", opacity: 1, offset: 0.25 }, { transform: "none", opacity: 1 }], { duration: 620, easing: "ease-out" });
    caja.animate([0, 9, -8, 6, -5, 3, -2, 0].map((q, i) => ({ transform: "translate(" + q + "px, " + (i % 2 ? -q : q) * 0.7 + "px)" })), { duration: 520 });
  }
  function hito(color) { anillos.push({ x: punto.x, y: punto.y, r: 62, t: 0, dur: 0.8, color: color || "255,226,140" }); }
  function cobrar() {
    hito();
    anillos.push({ x: punto.x, y: punto.y, r: 110, t: -0.12, dur: 1, color: "255,243,201" });
    soltar(46, () => { const a = Math.random() * 6.28, q = 24 + Math.random() * 90; return { x: punto.x, y: punto.y, vx: Math.cos(a) * q, vy: Math.sin(a) * q - 30, r: 1 + Math.random() * 1.7, vida: 0.7 + Math.random() * 0.8, max: 1.5, tipo: "moneda" }; });
  }
  return { nodo: caja, pintar, estallar, cobrar, hito };
}

function cohetePreparado(cont) {                       // antes de apostar: el cohete espera en la plataforma
  const caja = el("div", "cohete"), g = crearGraficoCohete(0.1);
  caja.append(el("div", "cohete-marcador", "×1.00"), g.nodo, el("div", "cohete-estado", "Listo para despegar. Retírate antes de que explote."));
  cont.appendChild(caja);
  g.pintar(-9, {});
}
