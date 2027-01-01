"use strict";
/*
  Lo que pasa cuando ganas y cuando la sala entra en fiebre.
    Premio normal       → una placa dorada y unas monedas
    Gran premio (×10)   → pantalla oscura, fuegos artificiales y el zorro que no se lo cree
    Legendario (×50 o el bote) → todo lo anterior, con letras a pincel, dos abanicos y una cuenta que sube por tramos
*/
const ORO_FIESTA = [255, 206, 96], TONOS_FIESTA = [[255, 206, 96], [255, 96, 128], [122, 190, 255], [186, 120, 255], [120, 235, 170]];

/* ---------- Mensaje dorado de premio ---------- */
let quitarPremio = null;
function nivelPremio(pago, apostado) { const veces = apostado > 0 ? pago / apostado : 0; return veces >= 50 ? 3 : veces >= 10 ? 2 : 1; }

function dibujarAbanico() {
  const s = svg("svg", { viewBox: "0 0 120 80", class: "abanico-fiesta", "aria-hidden": "true" });
  for (let i = 0; i < 9; i++) { const a = (-80 + i * 20) * Math.PI / 180, b = a + 20 * Math.PI / 180, x = (g, r) => (60 + Math.sin(g) * r).toFixed(1) + " " + (72 - Math.cos(g) * r).toFixed(1); s.appendChild(svg("path", { d: "M" + x(a, 16) + " L" + x(a, 62) + " L" + x(b, 62) + " L" + x(b, 16) + " Z", fill: i % 2 ? "#c4203b" : "#e0405a", stroke: "#f5dfa3", "stroke-width": 1.2 })); }
  s.append(svg("circle", { cx: 60, cy: 36, r: 11, fill: "#ffd766" }), svg("circle", { cx: 60, cy: 72, r: 4, fill: "#dcb55c" }));
  return s;
}
function zorroDeFiesta(legendario) {
  const z = el("div", "premio-zorro" + (legendario ? " baila" : "")), b = Zorro.busto();
  b.classList.add(legendario ? "es-feliz" : "es-asombro");
  if (legendario) z.append(dibujarAbanico(), dibujarAbanico());
  z.appendChild(b);
  return z;
}

// op: { nivel, titulo, detalle } para celebrar algo que no es una apuesta (el bote). No tapa los clics; un toque la cierra.
function mostrarPremio(pago, apostado, op = {}) {
  if (quitarPremio) quitarPremio();
  const veces = apostado > 0 ? pago / apostado : 0, nivel = op.nivel || nivelPremio(pago, apostado);
  const capa = el("div", "recompensa nivel-" + nivel), placa = el("div", "premio-placa");
  capa.setAttribute("role", "status");
  capa.appendChild(el("div", "premio-rayos"));
  if (nivel === 3) { const k = el("span", "premio-kanji", "大当り"); k.lang = "ja"; k.setAttribute("aria-hidden", "true"); capa.appendChild(k); }
  placa.appendChild(el("span", "premio-titulo", op.titulo || ["¡Ganaste!", "¡Gran premio!", "¡Premio legendario!"][nivel - 1]));
  const cifra = el("strong", "premio-cifra", "+" + pago.toLocaleString("es", MILES));
  placa.appendChild(cifra);
  const factor = veces.toLocaleString("es", { maximumFractionDigits: 2 });
  placa.appendChild(el("span", "premio-detalle", op.detalle || unidad(pago) + (veces > 0 ? ", ×" + factor + " tu apuesta" : "")));
  const centro = el("div", "premio-centro");
  if (nivel > 1) centro.appendChild(zorroDeFiesta(nivel === 3));
  centro.appendChild(placa);
  capa.appendChild(centro);
  document.body.appendChild(capa);

  const dur = [2600, 4600, 7600][nivel - 1];
  if (!reducir) {
    const inicio = performance.now() + [0, 250, 900][nivel - 1], subida = [600, 1500, 2900][nivel - 1];
    let tramo = 0;
    const contar = (t) => {
      const k = Math.min(1, Math.max(0, (t - inicio) / subida)), f = 1 - Math.pow(1 - k, 3);
      cifra.textContent = "+" + Math.round(pago * f).toLocaleString("es", MILES);
      if (nivel > 1 && Math.floor(f * 4) > tramo) { tramo = Math.floor(f * 4); cifra.animate([{ transform: "scale(1.16)" }, { transform: "none" }], { duration: 240, easing: "ease-out" }); sonar("clavija", { fuerza: 1 }); }
      if (k < 1 && capa.isConnected) requestAnimationFrame(contar);
    };
    requestAnimationFrame(contar);
    lloverMonedas(capa, [14, 40, 95][nivel - 1], dur);
    if (nivel > 1) {
      const c = chispear(capa, { tope: nivel === 3 ? 1100 : 650, escala: 1 }), W = innerWidth, H = innerHeight;
      const lanzar = nivel === 3 ? 13 : 5;
      for (let i = 0; i < lanzar; i++) fuegoArtificial(c, (i % 2 ? entre(0.58, 0.93) : entre(0.07, 0.42)) * W, entre(0.1, 0.42) * H, H, TONOS_FIESTA[i % 5], { espera: (nivel === 3 ? 0.8 : 0.15) + i * (nivel === 3 ? 0.4 : 0.5), sonido: i % 2 === 0, n: nivel === 3 ? 84 : 62, fuerza: Math.min(W, H) * (nivel === 3 ? 0.4 : 0.32) });
      if (nivel === 3) setTimeout(() => {              // las letras caen y levantan una onda de chispas
        if (!capa.isConnected) return;
        sonar("explosion");
        capa.animate([0, 10, -9, 6, -4, 2, 0].map((q, i) => ({ transform: "translate(" + q + "px, " + (i % 2 ? -q : q) + "px)" })), { duration: 420 });
        c.soltar(120, (i) => { const a = (i / 120) * 6.283, q = entre(0.6, 1) * W * 0.55; return { x: W / 2, y: H / 2, vx: Math.cos(a) * q, vy: Math.sin(a) * q * 0.7, roce: 0.95, vida: entre(0.7, 1.3), r: entre(4, 9), color: ORO_FIESTA, tipo: "luz" }; });
      }, 430);
    }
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
  return dur;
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

/* ---------- La sala en fiebre ---------- */
// Un marco de fuego alrededor de la pantalla mientras dura. Arde menos cuando queda poco tiempo.
const SalaFiebre = (() => {
  let capa = null, fuerza = 1;
  function encender(conOnda) {
    if (capa) return;
    capa = el("div", "fiebre-capa");
    capa.setAttribute("aria-hidden", "true");
    document.body.appendChild(capa);
    if (reducir) return;
    if (conOnda) { const o = el("i", "fiebre-onda"); capa.appendChild(o); setTimeout(() => o.remove(), 1300); }
    const c = chispear(capa, { escala: 0.5, tope: 520, clase: "llamas" });
    let sobra = 0;
    c.emitir((dt, W, H) => {
      sobra += dt * Math.min(330, W / 4.2) * fuerza;
      const n = Math.floor(sobra);
      sobra -= n;
      c.soltar(n, () => {
        const q = Math.random(), lado = q < 0.24 ? -1 : q < 0.48 ? 1 : 0, r = entre(18, 42);
        if (lado) { const y = H * (1 - Math.pow(Math.random(), 1.6) * 0.95); return { x: lado < 0 ? entre(-10, 6) : W - entre(-10, 6), y, vx: -lado * entre(0, 20), vy: -entre(70, 170), vida: entre(0.35, 0.8), r, fuego: true, color: ORO_FIESTA, tipo: "luz" }; }
        const baja = document.body.classList.contains("en-mesa") ? 0.45 : 1;   // en la mesa, llamas cortas: debajo están los botones
        return { x: Math.random() * W, y: H + (baja < 1 ? 24 : 10), vx: entre(-16, 16), vy: -entre(60, 165) * baja, vida: entre(0.4, 0.95), r, fuego: true, color: ORO_FIESTA, tipo: "luz" };
      });
      if (Math.random() < dt * 9) c.soltar(1, () => ({ x: Math.random() * W, y: H, vx: entre(-30, 30), vy: -entre(150, 330), roce: 0.995, vida: entre(1.4, 2.9), r: entre(2, 4.5), titila: true, color: Math.random() < 0.5 ? [255, 180, 80] : [255, 110, 160], tipo: "luz" }));   // pavesas
    });
  }
  function apagar() {
    if (!capa) return;
    const vieja = capa;
    capa = null;
    vieja.classList.add("fuera");
    setTimeout(() => vieja.remove(), 900);
  }
  return { vestir(quedan, conOnda) { if (quedan <= 0) return apagar(); encender(conOnda); fuerza = Math.min(1, 0.35 + quedan / 15000); } };
})();
