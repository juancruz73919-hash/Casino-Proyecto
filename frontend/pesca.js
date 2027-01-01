"use strict";
/*
  Pesca de koi. Todo el estanque se dibuja en un lienzo: los peces nadan solos, el anzuelo vuela,
  pica una sombra y sale lo que el servidor ya sorteó. El acuario usa el mismo estanque con tus peces.
*/
const PECES = {                                  // cuerpo, aletas, manchas [posición a lo largo, lado, tamaño, color]
  carpa_gris: { base: "#8b9698", lomo: "#5f6b6e", aleta: "#aab4b5", manchas: [] },
  carpa_azul: { base: "#6f93bd", lomo: "#3f5f88", aleta: "#d98a56", manchas: [[0.3, 0.8, 0.1, "#d98a56"], [0.52, -0.8, 0.1, "#d98a56"]] },
  koi_naranja: { base: "#f47f2c", lomo: "#d35c12", aleta: "#ffc08d", manchas: [] },
  koi_limon: { base: "#f8d648", lomo: "#dba915", aleta: "#fff0a8", manchas: [] },
  koi_kohaku: { base: "#fff8ef", lomo: "#f1e2d6", aleta: "#ffffff", manchas: [[0.16, 0, 0.15, "#d7263d"], [0.42, 0.25, 0.19, "#d7263d"], [0.7, -0.2, 0.14, "#d7263d"]] },
  koi_tancho: { base: "#ffffff", lomo: "#eae6ee", aleta: "#ffffff", manchas: [[0.13, 0, 0.115, "#d7263d"]] },
  koi_dorado: { base: "#f3bd35", lomo: "#fff0b0", aleta: "#ffe08a", manchas: [], brillo: "rgba(255,205,90,.75)" },
  koi_platino: { base: "#e6ecfa", lomo: "#ffffff", aleta: "#f7faff", manchas: [], brillo: "rgba(200,220,255,.8)" },
  dragon: { base: "#2aa57c", lomo: "#d9a441", aleta: "#f5dfa3", manchas: [], brillo: "rgba(120,255,200,.6)", dragon: true },
  bota: { bota: true },
};

// Pinta un pez visto desde arriba, con la cabeza hacia "a". sombra = solo su silueta.
function pintarPez(g, id, x, y, a, largo, t, sombra) {
  const p = PECES[id] || PECES.carpa_gris;
  g.save();
  g.translate(x, y);
  g.rotate(a);
  if (p.bota) { pintarBota(g, largo, sombra); g.restore(); return; }
  const N = p.dragon ? 30 : 14, ancho = largo * (p.dragon ? 0.045 : 0.135), onda = p.dragon ? 0.085 : 0.05, vueltas = p.dragon ? 9 : 3.6;
  const eje = [], medio = [];
  for (let i = 0; i <= N; i++) {
    const s = i / N;
    eje.push([largo * (0.5 - s), Math.sin(t * 5 - s * vueltas) * onda * largo * Math.pow(s, p.dragon ? 0.6 : 1.3)]);
    medio.push(ancho * (p.dragon ? Math.min(1, 0.75 + s) * (1 - Math.pow(s, 3) * 0.85) : Math.pow(Math.sin(Math.PI * Math.min(1, 0.1 + s * 0.87)), 0.75)));
  }
  const en = (s) => eje[Math.min(N, Math.max(0, Math.round(s * N)))];
  const color = (c) => sombra || c;
  if (p.brillo && !sombra) { g.shadowColor = p.brillo; g.shadowBlur = largo * 0.16; }

  // aletas y cola, por debajo del cuerpo
  g.fillStyle = color(p.aleta);
  g.globalAlpha = sombra ? 1 : 0.82;
  const cola = eje[N], previa = eje[N - 2], ac = Math.atan2(cola[1] - previa[1], cola[0] - previa[0]) + Math.sin(t * 5 - vueltas - 0.6) * 0.3;
  g.save();
  g.translate(cola[0], cola[1]);
  g.rotate(ac);
  const lc = largo * (p.dragon ? 0.09 : 0.2);
  g.beginPath();
  g.moveTo(-lc * 0.25, 0);
  g.quadraticCurveTo(lc * 0.5, -lc * 0.2, lc, -lc * 0.55);
  g.quadraticCurveTo(lc * 0.65, 0, lc, lc * 0.55);
  g.quadraticCurveTo(lc * 0.5, lc * 0.2, -lc * 0.25, 0);
  g.fill();
  g.restore();
  (p.dragon ? [0.2, 0.55] : [0.27, 0.6]).forEach((s, n) => [-1, 1].forEach((lado) => {
    const [ex, ey] = en(s), l = largo * (p.dragon ? 0.07 : n ? 0.08 : 0.15);
    g.save();
    g.translate(ex, ey + lado * ancho * 0.7);
    g.rotate(lado * (2.2 + Math.sin(t * 3 + n) * 0.22));
    g.beginPath();
    g.ellipse(l * 0.5, 0, l * 0.62, l * 0.3, 0, 0, 7);
    g.fill();
    g.restore();
  }));
  g.globalAlpha = 1;

  const contorno = () => {
    g.beginPath();
    eje.forEach(([ex, ey], i) => (i ? g.lineTo(ex, ey - medio[i]) : g.moveTo(ex + ancho * 0.5, ey)));
    for (let i = N; i >= 0; i--) g.lineTo(eje[i][0], eje[i][1] + medio[i]);
    g.closePath();
  };
  g.fillStyle = color(p.base);
  contorno();
  g.fill();
  g.shadowBlur = 0;
  if (sombra) {
    if (p.dragon) { g.beginPath(); g.arc(eje[0][0], eje[0][1], ancho * 1.7, 0, 7); g.fill(); }
    g.restore();
    return;
  }

  g.save();
  contorno();
  g.clip();
  g.strokeStyle = p.lomo;                        // el lomo
  g.globalAlpha = p.brillo ? 0.9 : 0.5;
  g.lineWidth = ancho * (p.dragon ? 0.7 : 0.5);
  g.lineCap = "round";
  g.beginPath();
  eje.forEach(([ex, ey], i) => (i ? g.lineTo(ex, ey) : g.moveTo(ex, ey)));
  g.stroke();
  g.globalAlpha = 1;
  p.manchas.forEach(([s, lado, r, c]) => {
    const [ex, ey] = en(s);
    g.fillStyle = c;
    g.beginPath();
    g.ellipse(ex, ey + lado * ancho, r * largo * 0.72, r * largo * (p.manchas.length === 1 ? 0.72 : 0.6), 0.3, 0, 7);
    g.fill();
  });
  g.restore();
  if (p.dragon) pintarCabezaDragon(g, eje[0], ancho, t);
  else {
    g.fillStyle = "#17121b";
    [-1, 1].forEach((l) => { g.beginPath(); g.arc(largo * 0.41, en(0.09)[1] + l * ancho * 0.62, largo * 0.017, 0, 7); g.fill(); });
  }
  g.restore();
}

function pintarCabezaDragon(g, [x, y], r, t) {
  g.save();
  g.translate(x, y);
  g.fillStyle = "#d9a441";                       // melena
  for (let i = 0; i < 9; i++) { g.save(); g.rotate(1.7 + i * 0.37); g.beginPath(); g.ellipse(r * 1.7, 0, r * 1.15, r * 0.42, 0, 0, 7); g.fill(); g.restore(); }
  g.fillStyle = "#2aa57c";
  g.beginPath(); g.ellipse(r * 0.5, 0, r * 2.1, r * 1.45, 0, 0, 7); g.fill();
  g.beginPath(); g.ellipse(r * 2.1, 0, r * 1.05, r * 0.95, 0, 0, 7); g.fill();
  g.strokeStyle = "#f3e4c0"; g.lineWidth = r * 0.42; g.lineCap = "round";
  [-1, 1].forEach((l) => { g.beginPath(); g.moveTo(-r * 0.3, l * r * 0.8); g.quadraticCurveTo(-r * 1.8, l * r * 1.4, -r * 2.9, l * r * 2.3); g.stroke(); });
  g.strokeStyle = "#f5dfa3"; g.lineWidth = r * 0.2;
  [-1, 1].forEach((l) => { g.beginPath(); g.moveTo(r * 2.6, l * r * 0.6); g.quadraticCurveTo(r * 4, l * r * (2 + Math.sin(t * 4) * 0.5), r * 1.8, l * r * 3.4); g.stroke(); });
  [-1, 1].forEach((l) => { g.fillStyle = "#ffe14d"; g.beginPath(); g.arc(r * 0.9, l * r * 0.75, r * 0.38, 0, 7); g.fill(); g.fillStyle = "#17121b"; g.beginPath(); g.arc(r, l * r * 0.75, r * 0.17, 0, 7); g.fill(); });
  g.restore();
}

function pintarBota(g, largo, sombra) {
  const u = largo / 100;
  g.scale(u, u);
  g.lineJoin = "round";
  g.beginPath();
  g.moveTo(-24, -42); g.lineTo(8, -42); g.lineTo(9, 4); g.quadraticCurveTo(44, 8, 44, 30); g.lineTo(-26, 30); g.closePath();
  g.fillStyle = sombra || "#7a4a2c";
  g.fill();
  if (sombra) return;
  g.strokeStyle = "#1d0f14"; g.lineWidth = 4; g.stroke();
  g.fillStyle = "#3a2218"; g.fillRect(-27, 28, 72, 9); g.strokeRect(-27, 28, 72, 9);
  g.fillStyle = "#a56a3c"; g.fillRect(-28, -46, 40, 12); g.strokeRect(-28, -46, 40, 12);
  g.strokeStyle = "#e8d9b0"; g.lineWidth = 3;
  g.beginPath(); g.moveTo(-2, -24); g.lineTo(10, -20); g.moveTo(-2, -12); g.lineTo(10, -8); g.moveTo(0, 0); g.lineTo(14, 6); g.stroke();
  g.fillStyle = "#4f9a5a"; g.beginPath(); g.ellipse(-22, -30, 6, 13, 0.5, 0, 7); g.fill(); g.beginPath(); g.ellipse(-17, -16, 5, 11, -0.4, 0, 7); g.fill();
}

// Un retrato suelto (tabla, captura, acuario y lobby). vivo = sigue nadando mientras esté en la página.
function retratoPez(id, ancho, alto, vivo, sombra) {
  const c = el("canvas", "pz-retrato"), k = Math.min(2, window.devicePixelRatio || 1);
  c.width = ancho * k; c.height = alto * k;
  c.style.width = ancho + "px";
  const g = c.getContext("2d");
  const largo = id === "bota" ? alto * 0.95 : ancho * (id === "dragon" ? 0.8 : 0.72);
  const pintar = (t) => {
    g.setTransform(k, 0, 0, k, 0, 0);
    g.clearRect(0, 0, ancho, alto);
    pintarPez(g, id, ancho * (id === "bota" ? 0.46 : 0.53), alto * (id === "bota" ? 0.52 : 0.5), 0, largo, t, sombra);
  };
  pintar(0.4);
  if (vivo && !reducir) {
    let visto = false;
    const paso = (ms) => { if (c.isConnected) visto = true; else if (visto) return; pintar(ms / 1000); requestAnimationFrame(paso); };
    requestAnimationFrame(paso);
  }
  return c;
}

const CANAS = { cana_lacada: ["#c4203b", "#ffd0d8"], cana_jade: ["#2fa57c", "#d6ffe9"], cana_imperial: ["#f0c455", "#ffe9a8"] };
function colorCana() {
  const id = Object.keys(CANAS).find((c) => document.body.classList.contains("lleva-" + c));
  return id ? CANAS[id] : ["#a9753f", "#f3eee2"];
}

class Estanque {
  constructor(especies, conCana) {
    this.W = 900; this.H = 400;
    this.lienzo = el("canvas", "pz-estanque");
    this.lienzo.setAttribute("aria-hidden", "true");
    this.k = Math.min(2, window.devicePixelRatio || 1);
    this.lienzo.width = this.W * this.k; this.lienzo.height = this.H * this.k;
    this.g = this.lienzo.getContext("2d");
    this.conCana = conCana;
    this.pasos = []; this.ondas = []; this.gotas = [];
    this.linea = null; this.sombra = null; this.tension = 0; this.luz = 0;
    this.fondo = this.capa((g) => this.pintarFondo(g));
    this.hojas = this.capa((g) => this.pintarHojas(g));
    this.noche = crearNoche();
    this.petalos = Array.from({ length: 9 }, () => ({ x: Math.random() * 900, y: Math.random() * 400, a: Math.random() * 7, v: 5 + Math.random() * 7 }));
    this.poner(especies);
  }
  poner(especies) {
    this.peces = especies.map((id) => ({ id, x: 150 + Math.random() * 600, y: 90 + Math.random() * 220, a: Math.random() * 6.28, v: 24 + Math.random() * 22, giro: 0, fase: Math.random() * 9, prisa: 0,
      largo: id === "dragon" ? 300 : id.startsWith("carpa") ? 74 + Math.random() * 18 : 90 + Math.random() * 26 }));
  }
  capa(pintar) {
    const c = document.createElement("canvas");
    c.width = this.lienzo.width; c.height = this.lienzo.height;
    const g = c.getContext("2d");
    g.scale(this.k, this.k);
    pintar(g);
    return c;
  }
  pintarFondo(g) {
    const agua = g.createRadialGradient(450, 190, 40, 450, 200, 520);
    agua.addColorStop(0, "#246c86"); agua.addColorStop(0.5, "#123f62"); agua.addColorStop(1, "#071a33");
    g.fillStyle = agua;
    g.fillRect(0, 0, 900, 400);
    g.fillStyle = "rgba(6, 32, 38, .35)";        // piedras del fondo
    for (let i = 0; i < 60; i++) { g.beginPath(); g.ellipse((i * 157) % 900, (i * 83) % 400, 8 + (i * 7) % 20, 6 + (i * 5) % 12, i, 0, 7); g.fill(); }
  }
  pintarHojas(g) {
    for (let i = 0; i < 46; i++) {               // la orilla de piedra
      const t = (i / 46) * 6.283, x = 450 + Math.cos(t) * 468, y = 200 + Math.sin(t) * 218, r = 26 + (i * 13) % 17;
      const px = Math.max(-6, Math.min(906, x)), py = Math.max(-6, Math.min(406, y));
      g.fillStyle = "rgba(4, 20, 26, .5)"; g.beginPath(); g.ellipse(px + 3, py + 6, r * 1.25, r * 0.95, t, 0, 7); g.fill();
      g.fillStyle = ["#6d6a78", "#5a5766", "#7d7988"][i % 3]; g.beginPath(); g.ellipse(px, py, r * 1.2, r * 0.9, t, 0, 7); g.fill();
      g.fillStyle = "rgba(255, 255, 255, .13)"; g.beginPath(); g.ellipse(px - r * 0.25, py - r * 0.3, r * 0.6, r * 0.32, t, 0, 7); g.fill();
    }
    [[120, 92, 40, 0.3], [178, 62, 27, 2], [90, 158, 24, 4], [790, 96, 42, 2.4], [836, 158, 27, 0.8], [146, 322, 34, 5.3], [96, 276, 22, 1.2], [742, 58, 22, 4.4]].forEach(([x, y, r, a], i) => {
      g.save(); g.translate(x, y); g.rotate(a);
      g.fillStyle = "rgba(4, 24, 28, .4)"; g.beginPath(); g.arc(4, 7, r, 0.28, 6.0); g.lineTo(0, 0); g.fill();
      g.fillStyle = i % 2 ? "#4f9a5a" : "#3b8350"; g.beginPath(); g.arc(0, 0, r, 0.28, 6.0); g.lineTo(0, 0); g.fill();
      g.strokeStyle = "rgba(220, 255, 200, .3)"; g.lineWidth = 1.3;
      for (let k = 1; k < 9; k++) { g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(0.3 + k * 0.63) * r * 0.88, Math.sin(0.3 + k * 0.63) * r * 0.88); g.stroke(); }
      if (i === 0 || i === 3 || i === 5) {       // flores de loto
        [["#f0a0b4", 8, r * 0.46], ["#ffd9e2", 7, r * 0.3]].forEach(([c, n, l]) => { g.fillStyle = c; for (let k = 0; k < n; k++) { g.save(); g.rotate((k * 6.283) / n); g.beginPath(); g.ellipse(l * 0.75, 0, l * 0.75, l * 0.34, 0, 0, 7); g.fill(); g.restore(); } });
        g.fillStyle = "#f3cf6a"; g.beginPath(); g.arc(0, 0, r * 0.13, 0, 7); g.fill();
      }
      g.restore();
    });
  }

  // un paso de animación: fn(0..1). Si el navegador duerme la pestaña, el reloj de respaldo lo termina igual
  animar(dur, fn) {
    if (reducir || !dur) { fn(1); return Promise.resolve(); }
    return new Promise((listo) => {
      const p = { t0: performance.now(), dur, fn, fin: () => { if (p.hecho) return; p.hecho = true; fn(1); listo(); } };
      this.pasos.push(p);
      setTimeout(p.fin, dur + 120);
    });
  }
  salpicar(x, y, fuerza) {
    for (let i = 0; i < 3; i++) this.ondas.push({ x, y, r: 4, retraso: i * 0.16, vida: 0, max: 40 + 42 * fuerza });
    for (let i = 0; i < 8 + 14 * fuerza; i++) { const a = Math.random() * 6.28, v = 40 + Math.random() * 130 * fuerza; this.gotas.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6 - 60 * fuerza, vida: 0 }); }
  }

  arrancar() {
    if (reducir) { this.pintar(0.5, 0); return; }
    if (this.vivo) return;
    this.vivo = true;
    let antes = performance.now(), fuera = 0;
    const cuadro = (ms) => {
      if (!this.lienzo.isConnected || !this.lienzo.offsetParent) { if (++fuera > 20) { this.vivo = false; return; } }
      else fuera = 0;
      const dt = Math.min(0.05, (ms - antes) / 1000);
      antes = ms;
      this.pasos = this.pasos.filter((p) => { if (p.hecho) return false; const f = (performance.now() - p.t0) / p.dur; if (f >= 1) { p.fin(); return false; } p.fn(Math.max(0, f)); return true; });
      if (!fuera) this.pintar(ms / 1000, dt);
      requestAnimationFrame(cuadro);
    };
    requestAnimationFrame(cuadro);
  }

  mover(p, dt, t) {
    p.giro += (Math.random() - 0.5) * 3 * dt;
    p.giro *= 0.985;
    this.peces.forEach((o) => {                  // que no naden unos encima de otros
      if (o === p) return;
      const ox = p.x - o.x, oy = p.y - o.y, lejos = Math.hypot(ox, oy) || 1;
      if (lejos > 105) return;
      const f = (1 - lejos / 105) * 26 * dt;
      p.x += (ox / lejos) * f;
      p.y += (oy / lejos) * f;
      const g = Math.atan2(oy, ox) - p.a;
      p.a += Math.atan2(Math.sin(g), Math.cos(g)) * dt * (1 - lejos / 105) * 0.9;
    });
    const dx = 450 - p.x, dy = 200 - p.y, borde = Math.hypot(dx / 370, dy / 145);
    if (borde > 0.9) {                          // cerca de la orilla, vuelve al centro
      let d = Math.atan2(dy, dx) - p.a;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      p.a += d * dt * Math.min(2.4, borde * 1.5);
    }
    p.a += p.giro * dt * 1.6;
    p.prisa = Math.max(0, p.prisa - dt * 1.4);
    const v = p.v * (1 + p.prisa * 4) * (p.id === "dragon" ? 1.5 : 1);
    p.x += Math.cos(p.a) * v * dt;
    p.y += Math.sin(p.a) * v * dt;
    p.fase += dt * (0.7 + v / 60);
  }

  pintar(t, dt) {
    const g = this.g;
    g.setTransform(this.k, 0, 0, this.k, 0, 0);
    g.drawImage(this.fondo, 0, 0, 900, 400);
    this.noche.luna(g, t);
    this.peces.forEach((p) => { this.mover(p, dt, t); pintarPez(g, p.id, p.x + 10, p.y + 16, p.a, p.largo, p.fase, "rgba(4, 26, 32, .35)"); });
    if (this.luz > 0) {
      const l = this.linea || { x: 450, y: 200 }, r = g.createRadialGradient(l.x, l.y, 0, l.x, l.y, 190);
      r.addColorStop(0, "rgba(255, 226, 140, " + 0.85 * this.luz + ")"); r.addColorStop(1, "rgba(255, 200, 90, 0)");
      g.fillStyle = r; g.fillRect(0, 0, 900, 400);
    }
    this.peces.forEach((p) => pintarPez(g, p.id, p.x, p.y, p.a, p.largo, p.fase));
    if (this.sombra) pintarPez(g, "koi_kohaku", this.sombra.x, this.sombra.y, this.sombra.a, 118, t * (1 + this.tension * 3), "rgba(3, 18, 24, .72)");
    g.strokeStyle = "rgba(200, 226, 255, .1)";   // el vaivén del agua
    g.lineWidth = 2.4;
    for (let i = 0; i < 7; i++) { g.beginPath(); for (let x = 0; x <= 900; x += 45) g.lineTo(x, 40 + i * 54 + Math.sin(x * 0.013 + t * 0.9 + i * 1.7) * 13); g.stroke(); }
    this.ondas = this.ondas.filter((o) => (o.vida += dt) < 1.3 + o.retraso);
    this.ondas.forEach((o) => { const f = (o.vida - o.retraso) / 1.2; if (f <= 0 || f >= 1) return; g.strokeStyle = "rgba(235, 255, 252, " + 0.65 * (1 - f) + ")"; g.lineWidth = 2.6; g.beginPath(); g.ellipse(o.x, o.y, o.r + o.max * f, (o.r + o.max * f) * 0.62, 0, 0, 7); g.stroke(); });
    g.drawImage(this.hojas, 0, 0, 900, 400);
    this.petalos.forEach((p) => { p.x += p.v * dt; p.a += dt * 0.3; if (p.x > 910) p.x = -10; g.save(); g.translate(p.x, p.y + Math.sin(t + p.v) * 5); g.rotate(p.a); g.fillStyle = "#ffc4d4"; g.beginPath(); g.ellipse(0, 0, 7, 4, 0, 0, 7); g.fill(); g.restore(); });
    if (Math.random() < dt * 0.5) { const p = this.peces[Math.floor(Math.random() * this.peces.length)]; if (p) this.ondas.push({ x: p.x, y: p.y, r: 2, retraso: 0, vida: 0, max: 26 }); }   // un pez roza la superficie
    this.noche.luces(g, t, dt, this.luz > 0.05 ? this.linea : null);
    if (this.conCana) this.pintarCana(g, t);
    this.gotas = this.gotas.filter((o) => (o.vida += dt) < 0.7);
    this.gotas.forEach((o) => { o.vy += 330 * dt; o.x += o.vx * dt; o.y += o.vy * dt; g.fillStyle = "rgba(230, 252, 255, " + (1 - o.vida / 0.7) + ")"; g.beginPath(); g.arc(o.x, o.y, 3.2, 0, 7); g.fill(); });
  }

  pintarCana(g, t) {
    const [cana, hilo] = colorCana(), l = this.linea, temblor = this.tension ? Math.sin(t * 60) * 3 * this.tension : 0;
    const px = 590 - this.tension * 26 + temblor, py = 236 + this.tension * 34 + Math.sin(t * 1.3) * 2;
    if (l) {
      g.strokeStyle = hilo; g.lineWidth = 1.8;
      g.beginPath(); g.moveTo(px, py); g.quadraticCurveTo((px + l.x) / 2, (py + l.y) / 2 + (1 - this.tension) * 34 * (l.aire ? -1 : 1), l.x, l.y - 6); g.stroke();
      if (!l.hundido) {
        const y = l.y + (l.aire ? 0 : Math.sin(t * 3) * 1.6) + (l.toque || 0);
        g.fillStyle = "rgba(4, 26, 32, .4)"; if (!l.aire) { g.beginPath(); g.ellipse(l.x + 2, y + 7, 9, 4, 0, 0, 7); g.fill(); }
        g.fillStyle = "#fff"; g.beginPath(); g.arc(l.x, y, 8.5, 0, 7); g.fill();
        g.fillStyle = cana; g.beginPath(); g.arc(l.x, y, 8.5, Math.PI, 0); g.fill();
        g.strokeStyle = "#1d0f14"; g.lineWidth = 2; g.beginPath(); g.arc(l.x, y, 8.5, 0, 7); g.stroke();
      }
    }
    g.lineCap = "round";
    [["#1d0f14", 5], [cana, 0]].forEach(([c, mas]) => { g.strokeStyle = c; [[11, 0, 0.45], [7, 0.4, 0.8], [4, 0.75, 1]].forEach(([w, a, b]) => { g.lineWidth = w + mas; g.beginPath(); for (let i = 0; i <= 6; i++) { const f = a + ((b - a) * i) / 6; g.lineTo(745 + (px - 745) * f, 412 + (py - 412) * f - Math.sin(f * 3.1416) * (14 - this.tension * 46)); } g.stroke(); }); });
  }

  async lanzar(porcentaje, rapido) {             // toda la escena, hasta que la presa sale del agua
    const k = rapido ? 0.5 : 1, x = 270 + Math.random() * 210, y = 135 + Math.random() * 110;
    this.arrancar();
    this.linea = { x: 590, y: 236, aire: true };
    sonar("lanzarcana");
    await this.animar(480 * k, (f) => { this.linea.x = 590 + (x - 590) * f; this.linea.y = 236 + (y - 236) * f - Math.sin(f * Math.PI) * 130; });
    this.linea = { x, y, aire: false };
    this.salpicar(x, y, 0.5);
    sonar("chapuzon", { suave: true });
    this.peces.forEach((p) => { if (Math.hypot(p.x - x, p.y - y) < 130) { p.a = Math.atan2(p.y - y, p.x - x); p.prisa = 1; } });
    const a0 = Math.random() * 6.28, sx = x + Math.cos(a0) * 330, sy = y + Math.sin(a0) * 190;
    const rumbo = Math.atan2(y - sy, x - sx);
    await this.animar((950 + Math.random() * 500) * k, (f) => { const s = 1 - Math.pow(1 - f, 2); this.sombra = { x: sx + (x - Math.cos(rumbo) * 62 - sx) * s, y: sy + (y - Math.sin(rumbo) * 62 - sy) * s, a: rumbo + Math.sin(f * 9) * 0.12 }; });
    for (let i = 0; i < 2; i++) { sonar("tic"); this.ondas.push({ x, y, r: 4, retraso: 0, vida: 0, max: 24 }); await this.animar(210 * k, (f) => { this.linea.toque = Math.sin(f * Math.PI) * 7; }); }
    // ¡Picó! Cuanto más raro, más pelea (y solo entonces brilla el agua)
    const raro = porcentaje >= 1500, pelea = porcentaje >= 10000 ? 2900 : raro ? 1800 : porcentaje >= 300 ? 950 : porcentaje > 100 ? 650 : 380;
    this.linea.hundido = true;
    this.salpicar(x, y, 0.6);
    sonar("picada");
    if (raro) sonar("tension");
    await this.animar(pelea * k, (f) => {
      this.tension = Math.min(1, f * 5) * (raro ? 1 : 0.7);
      this.luz = raro ? f : 0;
      this.linea.x = x + Math.sin(f * pelea * 0.011) * 26; this.linea.y = y + Math.cos(f * pelea * 0.009) * 12;
      this.sombra = { x: this.linea.x + Math.cos(f * pelea * 0.008) * 34, y: this.linea.y + Math.sin(f * pelea * 0.008) * 20, a: f * pelea * 0.008 + 1.6 };
    });
    this.salpicar(this.linea.x, this.linea.y, raro ? 2 : 1);
    sonar("chapuzon");
    this.linea = null; this.sombra = null; this.tension = 0; this.luz = 0;
    if (reducir) this.pintar(0.5, 0);
  }
}

/* ---------- la mesa ---------- */
const VECINOS = ["carpa_gris", "koi_naranja", "carpa_azul", "koi_kohaku", "koi_limon", "carpa_gris", "koi_tancho", "koi_dorado", "koi_naranja"];
const PREMIOS_PESCA = [["bota", 0], ["carpa_gris", 40], ["koi_naranja", 150], ["koi_kohaku", 300], ["koi_dorado", 1500], ["dragon", 10000]];
const vecesPez = (p) => "×" + (p / 100).toLocaleString("es", { maximumFractionDigits: 2 });
let estanque = null, acuarioDatos = null;

function tarjetaCaptura(d) {
  const t = el("div", "pz-captura" + (d.porcentaje >= 1500 ? " rara" : d.porcentaje > 100 ? " buena" : ""));
  t.append(retratoPez(d.pez, 250, 116, true), el("strong", null, d.nombre));
  t.appendChild(el("span", null, d.cm + " cm, paga " + vecesPez(d.porcentaje)));
  if (d.nueva) t.appendChild(el("em", null, "¡Especie nueva para tu acuario!"));
  else if (d.record) t.appendChild(el("em", null, "¡Tu más grande hasta ahora!"));
  return t;
}

function renderPesca(e, cont) {
  if (!estanque) estanque = new Estanque(VECINOS, true);
  const d = e ? e.datos : {}, caja = el("div", "pesca"), agua = el("div", "pz-agua");
  agua.appendChild(estanque.lienzo);
  const pie = el("div", "pz-pie"), tabla = el("ul", "pz-tabla");
  PREMIOS_PESCA.forEach(([id, p]) => {
    const li = el("li");
    li.append(retratoPez(id, 58, 30), el("span", null, vecesPez(p)));
    li.dataset.porcentaje = String(p);
    if (d.pez && d.porcentaje === p) li.className = "salio";
    tabla.appendChild(li);
  });
  const b = el("button", "secundario pz-acuario", "Tu acuario");
  b.type = "button";
  b.addEventListener("click", abrirAcuario);
  pie.append(tabla, b);
  caja.append(agua, pie);
  cont.appendChild(caja);
  estanque.arrancar();
  const contar = () => api("/api/acuario").then((r) => { acuarioDatos = r; b.textContent = "Tu acuario: " + r.conseguidas + " de " + r.total; }).catch(() => {});
  if (acuarioDatos) b.textContent = "Tu acuario: " + acuarioDatos.conseguidas + " de " + acuarioDatos.total;
  if (!d.pez) { contar(); return null; }
  if (sesion.vistas.pesca === sesion.rondaId) { agua.appendChild(tarjetaCaptura(d)); return null; }
  sesion.vistas.pesca = sesion.rondaId;
  tabla.querySelectorAll(".salio").forEach((x) => x.classList.remove("salio"));   // se marca cuando sale del agua
  return estanque.lanzar(d.porcentaje, Recompensas.enFiebre()).then(async () => {
    agua.appendChild(tarjetaCaptura(d));
    const li = tabla.querySelector('[data-porcentaje="' + d.porcentaje + '"]');
    if (li) li.className = "salio";
    contar();
    await pausa(reducir ? 0 : 450);
  });
}

/* ---------- el acuario ---------- */
async function abrirAcuario() {
  try { acuarioDatos = await api("/api/acuario"); } catch (e) { return mostrarError(e.message); }
  const c = Recompensas.ventana("Tu acuario", "pz-ventana");
  const peces = [];                              // hasta 4 de cada especie nadando
  acuarioDatos.especies.forEach((x) => { if (x.id !== "bota") for (let i = 0; i < Math.min(x.cantidad, x.id === "dragon" ? 1 : 3); i++) peces.push(x.id); });
  const tuyo = new Estanque(peces, false), marco = el("div", "pz-agua");
  marco.appendChild(tuyo.lienzo);
  if (!peces.length) marco.appendChild(el("p", "pz-vacio", "Aún no nada nadie. Lanza el anzuelo."));
  const lista = el("ul", "pz-especies");
  acuarioDatos.especies.forEach((x) => {
    const li = el("li", x.cantidad ? "" : "falta");
    li.append(retratoPez(x.id, 118, 56, false, x.cantidad ? null : "rgba(245, 223, 163, .22)"), el("strong", null, x.nombre));
    li.appendChild(el("span", null, "Paga " + vecesPez(x.porcentaje) + ", sale el " + x.probabilidad.replace(" ", "\u00a0")));
    li.appendChild(el("small", null, x.cantidad ? "Tienes " + x.cantidad.toLocaleString("es", MILES) + ". Récord: " + x.record + " cm" : "Sin pescar"));
    lista.appendChild(li);
  });
  c.append(marco, lista);
  tuyo.arrancar();
}
