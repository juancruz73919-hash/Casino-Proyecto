"use strict";
/*
  Partículas: un lienzo transparente encima de cualquier pieza. Lo usan el fuego del dragón, las virutas del raspa,
  los fuegos artificiales de los premios, el modo fiebre y la lluvia de la calle.
    const c = chispear(nodo, { margen: 60 });
    c.soltar(20, () => ({ x, y, vx, vy, g, vida, r, tipo: "luz", color: [255, 200, 90] }));
  Tipos: luz (suma brillo) · humo · viruta (trocito que gira). El lienzo se quita solo cuando no queda nada.
*/
const SELLOS_LUZ = {};
function selloLuz(color, llama) {                             // un punto de luz ya difuminado: dibujar 300 cuesta muy poco
  const k = color.join(), clave = k + (llama ? "f" : "");
  if (SELLOS_LUZ[clave]) return SELLOS_LUZ[clave];
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d"), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  if (llama) { r.addColorStop(0, "rgba(" + k + ",.5)"); r.addColorStop(0.45, "rgba(" + k + ",.24)"); r.addColorStop(1, "rgba(" + k + ",0)"); }   // sin centro blanco: se suman muchas
  else { r.addColorStop(0, "rgba(255,255,245,1)"); r.addColorStop(0.16, "rgba(" + k + ",.95)"); r.addColorStop(0.42, "rgba(" + k + ",.3)"); r.addColorStop(1, "rgba(" + k + ",0)"); }
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  return (SELLOS_LUZ[clave] = c);
}

function chispear(nodo, op = {}) {
  const margen = op.margen || 0, escala = op.escala || Math.min(1.5, window.devicePixelRatio || 1);
  const lienzo = el("canvas", "chispas " + (op.clase || "")), g = lienzo.getContext("2d");
  lienzo.setAttribute("aria-hidden", "true");
  lienzo.style.inset = -margen + "px";
  let lista = [], emisor = null, corre = false, antes = 0, W = 0, H = 0;

  function medir() {
    W = nodo.clientWidth + margen * 2; H = nodo.clientHeight + margen * 2;
    const w = Math.round(W * escala), h = Math.round(H * escala);
    if (lienzo.width !== w || lienzo.height !== h) { lienzo.width = w; lienzo.height = h; }
  }
  function cuadro(ahora) {
    if (!nodo.isConnected || reducir || (!lista.length && !emisor)) { corre = false; lienzo.remove(); return; }
    const dt = Math.min(0.05, (ahora - antes) / 1000 || 0.016);
    antes = ahora;
    medir();
    if (emisor) emisor(dt, W - margen * 2, H - margen * 2, ahora / 1000);
    g.setTransform(escala, 0, 0, escala, margen * escala, margen * escala);
    g.clearRect(-margen, -margen, W, H);
    lista = lista.filter((p) => (p.vida -= dt) > 0);
    lista.forEach((p) => {
      if (p.espera > 0) { p.espera -= dt; p.vida += dt; return; }
      const roce = Math.pow(p.roce || 1, dt * 60);
      p.vy += (p.g || 0) * dt; p.vx *= roce; p.vy *= roce; p.x += p.vx * dt; p.y += p.vy * dt;
      const f = Math.min(1, p.vida / p.max);
      if (p.alPasar) p.alPasar(p, dt);
      if (p.tipo === "viruta") {
        g.save();
        g.globalAlpha = Math.min(1, f * 2.4);
        g.translate(p.x, p.y); g.rotate((p.giro += p.vg * dt)); g.scale(1, Math.cos(p.giro * 2.3) * 0.8 + 0.2);
        g.fillStyle = p.tono; g.fillRect(-p.r, -p.r * 0.42, p.r * 2, p.r * 0.84);
        g.restore();
      } else if (p.tipo === "humo") {
        g.globalAlpha = (p.opaco || 0.2) * f;
        g.fillStyle = "rgb(" + p.color.join() + ")";
        g.beginPath(); g.arc(p.x, p.y, p.r * (1 + (1 - f) * 2.2), 0, 7); g.fill();
      } else {
        const color = p.fuego ? (f > 0.62 ? [255, 176, 70] : f > 0.3 ? [255, 104, 26] : [196, 30, 26]) : p.color, r = p.r * (p.fuego ? 0.5 + f * 0.7 : 0.45 + f * 0.55);
        g.globalCompositeOperation = "lighter";
        g.globalAlpha = Math.min(1, f * 1.7) * (p.titila ? 0.55 + 0.45 * Math.sin(ahora / 38 + p.x) : 1);
        g.drawImage(selloLuz(color, p.fuego), p.x - r * 2, p.y - r * 2, r * 4, r * 4);
        g.globalCompositeOperation = "source-over";
      }
      g.globalAlpha = 1;
      if (p.vida - dt <= 0 && p.alMorir) p.alMorir(p);
    });
    requestAnimationFrame(cuadro);
  }
  function arrancar() {
    if (corre || reducir) return;
    corre = true;
    nodo.appendChild(lienzo);
    antes = performance.now();
    requestAnimationFrame(cuadro);
  }
  return {
    lienzo,
    soltar(n, crear) {
      if (reducir) return;
      for (let i = 0; i < n && lista.length < (op.tope || 700); i++) { const p = crear(i); p.max = p.max || p.vida; p.giro = p.giro || 0; lista.push(p); }
      arrancar();
    },
    emitir(fn) { emisor = fn; if (fn) arrancar(); },
  };
}
const entre = (a, b) => a + Math.random() * (b - a);

// Un cohete de feria: sube dejando estela y se abre en una esfera de chispas
function fuegoArtificial(c, x, yPico, desde, color, op = {}) {
  const sube = op.sube || 0.75, v = (yPico - desde) / sube;
  c.soltar(1, () => ({ x: x + entre(-30, 30), y: desde, vx: 0, vy: v, vida: sube, espera: op.espera || 0, r: 5, color: [255, 236, 190], tipo: "luz",
    alPasar: () => {}, alMorir: (p) => {
      if (op.sonido) sonar("petardo");
      const n = op.n || 70, fuerza = op.fuerza || 250;
      c.soltar(n, (i) => { const a = (i / n) * 6.283 + Math.random() * 0.1, q = fuerza * (i % 3 === 0 ? 0.5 : i % 3 === 1 ? 0.78 : 1) * entre(0.92, 1.06); return { x: p.x, y: p.y, vx: Math.cos(a) * q, vy: Math.sin(a) * q, g: 95, roce: 0.965, vida: entre(1, 1.7), r: entre(3.4, 5.4), color: i % 3 === 0 ? [255, 244, 205] : color, titila: i % 2, tipo: "luz" }; });
      c.soltar(1, () => ({ x: p.x, y: p.y, vx: 0, vy: 0, vida: 0.34, r: 90, color, tipo: "luz" }));
    } }));
}
