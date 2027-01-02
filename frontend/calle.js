"use strict";
/*
  El lobby: una calle japonesa. Cada juego es un local con su tejado, su letrero y su farol;
  al final están el gacha y el almacén. Un juego nuevo sale solo; si quieres, dale su fachada en FACHADAS.
*/
const FACHADAS = {                                     // techo: tejas · toldo · neon · pagoda · noren
  blackjack:      { techo: "tejas", muro: "#4a2733", color: "#3a2a66" },
  dados:          { techo: "noren", muro: "#4a2617", color: "#22305e" },
  tragamonedas:   { techo: "neon", muro: "#26123f", color: "#ff4fa0" },
  ruleta:         { techo: "toldo", muro: "#3b2145", color: "#c4203b" },
  carreras:       { techo: "toldo", muro: "#4f2a3c", color: "#2f7d52" },
  ruleta_europea: { techo: "tejas", muro: "#5a1230", color: "#7d1230" },
  crash:          { techo: "neon", muro: "#16194a", color: "#7be0ff" },
  raspa:          { techo: "tejas", muro: "#6b2a2a", color: "#b8321f" },
  torre:          { techo: "pagoda", muro: "#1f3f4a", color: "#24524d" },
  pesca:          { techo: "noren", muro: "#1d4a4a", color: "#1f7f84" },
  gacha:          { techo: "toldo", muro: "#56234a", color: "#d8608a" },
  tienda:         { techo: "noren", muro: "#4e2f1a", color: "#7a4526" },
};

function dibujarTecho(tipo, color) {
  const s = svg("svg", { viewBox: "0 0 240 70", class: "techo " + tipo, "aria-hidden": "true", preserveAspectRatio: "none" });
  const g = Escenas.pincel(s), oro = "#dcb55c", tinta = "#170d1e";
  if (tipo === "tejas" || tipo === "pagoda") {
    if (tipo === "pagoda") {
      g.r(88, 14, 64, 22, "#a5202f"); g.r(104, 18, 32, 18, "#ffd98a");
      g.p("M58 18 Q78 13 92 0 H148 Q162 13 182 18 V23 H58 Z", color, { stroke: oro, "stroke-width": 1.6 });
    }
    g.p("M0 58 Q22 52 34 26 H206 Q218 52 240 58 V68 H0 Z", color, { stroke: oro, "stroke-width": 2 });
    for (let x = 44; x < 204; x += 14) g.linea("M" + x + " 29 L" + (120 + (x - 120) * 1.26).toFixed(0) + " 56", "rgba(0,0,0,.32)", 2.4);
    for (let x = 8; x < 236; x += 14) g.c(x + 2, 62, 4.6, tinta);
    g.r(30, 20, 180, 8, tinta, { rx: 4 }); g.c(30, 24, 7, oro); g.c(210, 24, 7, oro);
  } else if (tipo === "toldo") {
    g.r(4, 14, 232, 12, tinta);
    for (let i = 0; i < 10; i++) { const x = 4 + i * 23.2; g.p("M" + x + " 24 H" + (x + 23.2) + " V54 a11.6 11.6 0 0 1 -23.2 0 Z", i % 2 ? "#f5ecd9" : color); }
    g.r(4, 24, 232, 8, tinta, { opacity: 0.22 });
  } else if (tipo === "noren") {
    g.p("M0 22 L12 4 H228 L240 22 Z", "#3a1c0d", { stroke: oro, "stroke-width": 1.6 }); g.r(8, 22, 224, 7, tinta);
    for (let i = 0; i < 5; i++) { const x = 14 + i * 43; g.p("M" + x + " 28 h41 v" + (34 + (i % 2) * 5) + " q-20 5 -41 0 Z", color); g.c(x + 20.5, 47, 7.5, "none", { stroke: "#f5ecd9", "stroke-width": 2.4 }); }
  } else {
    g.r(6, 20, 228, 48, "#140a26");
    const tubo = (d, c, w) => { g.linea(d, c, w * 3, { opacity: 0.25 }); g.linea(d, c, w, { class: "es-neon" }); };
    tubo("M14 28 H226 V60 H14 Z", color, 3);
    for (let x = 30; x < 220; x += 20) g.c(x, 44, 4, (x / 20) % 2 > 1 ? "#ffd84d" : color, { class: "es-titila", style: "animation-delay:-" + x / 40 + "s" });
    tubo("M96 20 L120 4 L144 20", "#ffd84d", 3);
  }
  return s;
}

function crearLocal({ id, clave, nombre, texto, arte, alPulsar }) {
  const f = FACHADAS[clave] || { techo: "tejas", muro: "#3a2050", color: "#56298a" };
  const b = el("button", "tarjeta local techo-" + f.techo);
  b.type = "button";
  if (id) b.id = id;
  b.style.setProperty("--muro", f.muro);
  b.style.setProperty("--rotulo", f.techo === "neon" ? f.color : "#dcb55c");
  const faroles = ["izq", "der"].map((lado) => { const x = el("i", "farol-local " + lado); x.setAttribute("aria-hidden", "true"); return x; });
  b.append(dibujarTecho(f.techo, f.color), el("span", "nombre", nombre), arte, el("span", "descripcion", texto), ...faroles);
  b.addEventListener("click", alPulsar);
  return b;
}

/* ================= La calle viva ================= */
// El cielo sigue la hora de tu reloj, el tiempo cambia según el día y la calle mejora con tu nivel.
const Calle = (() => {
  const ETAPAS = [                                     // lo que se gana en cada nivel; el dibujo de cada una está en cielo() y en calle.css
    [2, "guirnalda", "una guirnalda de faroles"], [3, "faroles", "faroles encendidos en cada local"], [4, "cimientos", "los cimientos de un castillo"],
    [5, "cerezos", "cerezos en flor"], [6, "piso1", "el primer piso del castillo"], [8, "koinobori", "carpas de tela al viento"],
    [10, "piso2", "el segundo piso del castillo"], [12, "castillo", "el castillo terminado"], [15, "oro", "el castillo de oro"], [20, "fuegos", "fuegos artificiales cada noche"],
  ];
  const HORAS = {
    amanecer:  { cielo: ["#3d4a8a", "#c77c8f", "#ffd3a0"], monte: "#7a6a9c", nieve: "#ffe6dc", casas: "#4a3a62", tejas: "#33264a", ventana: 0.35, estrellas: 12, nube: "#ffd9cf", suelo: ["#d9959a", "#6a4a78", "#3a2850"] },
    dia:       { cielo: ["#3b8fd0", "#8cc8ea", "#dff0ee"], monte: "#6d8fb8", nieve: "#ffffff", casas: "#8a7f9c", tejas: "#4d5878", ventana: 0.12, estrellas: 0, nube: "#ffffff", suelo: ["#b9d6de", "#7f8fa8", "#4a4a6a"] },
    atardecer: { cielo: ["#352a6c", "#c9505f", "#ffb35c"], monte: "#5d3a6e", nieve: "#ffd0a8", casas: "#3a1f46", tejas: "#251233", ventana: 0.6, estrellas: 18, nube: "#ff9f7a", suelo: ["#d9764f", "#5a2a58", "#2a1638"] },
    noche:     { cielo: ["#10163d", "#3c2763", "#7a3a63"], monte: "#4c3d7c", nieve: "#e9e4f5", casas: "#1f1238", tejas: "#150b2a", ventana: 0.75, estrellas: 80, nube: "#9a7ab0", suelo: ["#7a3a63", "#2b1744", "#1b0f30"] },
  };
  let visto = "", nivelVisto = 0, forzado = {};

  const horaDe = (h) => (h >= 5 && h < 8 ? "amanecer" : h >= 8 && h < 17 ? "dia" : h >= 17 && h < 20 ? "atardecer" : "noche");
  function climaDe(f) {                                // el mismo todo el día: sale de la fecha
    const a = Escenas.azar(f.getFullYear() * 400 + f.getMonth() * 31 + f.getDate() + 17);
    a(); a();
    const x = a();
    return x < 0.3 ? "lluvia" : x < 0.62 ? "petalos" : "despejado";
  }

  function castillo(g, x, y, pisos, oro, obra) {       // crece de abajo arriba; con andamios mientras falta
    const teja = oro ? "#d9a33a" : "#2f4a6a", muro = oro ? "#fff0c4" : "#efe6dc";
    g.p("M" + (x - 66) + " " + y + " L" + (x - 52) + " " + (y - 26) + " H" + (x + 52) + " L" + (x + 66) + " " + y + " Z", "#7b7488");
    for (let i = 0; i < 9; i++) g.linea("M" + (x - 58 + i * 14) + " " + (y - 2 - (i % 2) * 12) + " h9", "rgba(20,10,30,.4)", 2);
    const pieza = (k, pintar) => { const w = 90 - k * 17, h = 21; return pintar(x - w / 2, y - 26 - (k + 1) * h, w, h); };
    for (let k = 0; k < pisos; k++) pieza(k, (a, b, w, h) => {
      g.r(a + 6, b + 7, w - 12, h - 6, muro);
      for (let v = a + 12; v < a + w - 14; v += 11) g.r(v, b + 11, 5, 7, oro ? "#c4203b" : "#ffcf7a");
      g.p("M" + (a - 8) + " " + (b + 9) + " Q" + (a + 4) + " " + (b + 6) + " " + (a + 9) + " " + (b - 1) + " H" + (a + w - 9) + " Q" + (a + w - 4) + " " + (b + 6) + " " + (a + w + 8) + " " + (b + 9) + " Z", teja, { stroke: "#dcb55c", "stroke-width": 1 });
      if (k === pisos - 1) { g.p("M" + (x - w / 2 + 8) + " " + b + " L" + x + " " + (b - 13) + " L" + (x + w / 2 - 8) + " " + b + " Z", teja, { stroke: "#dcb55c", "stroke-width": 1 }); if (!obra) { g.c(x - 5, b - 13, 2.6, "#ffd766"); g.c(x + 5, b - 13, 2.6, "#ffd766"); } }
    });
    if (obra) pieza(pisos, (a, b, w, h) => g.linea("M" + a + " " + (y - 26) + " V" + (b - 6) + " M" + (a + w) + " " + (y - 26) + " V" + (b - 6) + " M" + x + " " + (b + h) + " V" + (b - 6) + " M" + (a - 5) + " " + (b + 4) + " H" + (a + w + 5) + " M" + a + " " + (b + h) + " L" + x + " " + (b + 4) + " L" + (a + w) + " " + (b + h), "#c9a05a", 2));
    if (oro) g.c(x, y - 70, 92, "#ffd766", { opacity: 0.13 });
  }

  function cielo(hora, tiene, recien) {
    const H = HORAS[hora], s = svg("svg", { viewBox: "0 0 1200 300", preserveAspectRatio: "xMidYMin slice", "aria-hidden": "true" }), g = Escenas.pincel(s);
    g.r(0, 0, 1200, 300, g.degradado([0, H.cielo[0], 0.3, H.cielo[1], 0.66, H.cielo[2], 1, H.suelo[0]]));
    if (H.estrellas) Escenas.estrellas(g, H.estrellas, 120, 17);
    if (hora === "noche") { g.c(1050, 48, 34, "#fff3cf"); g.c(1050, 48, 58, "#fff3cf", { opacity: 0.16 }); }
    else if (hora === "dia") { g.c(1030, 46, 27, "#fff6c9"); g.c(1030, 46, 46, "#fff6c9", { opacity: 0.32 }); g.c(1030, 46, 76, "#fff6c9", { opacity: 0.16 }); }
    else if (hora === "atardecer") { g.c(905, 104, 46, "#ffe08a"); g.c(905, 104, 84, "#ffd07a", { opacity: 0.3 }); }
    else { g.c(960, 116, 34, "#fff0c0"); g.c(960, 116, 72, "#ffe0b0", { opacity: 0.35 }); }
    g.grupo({ transform: "translate(-235 -92) scale(1.15)" }, (o) => {
      o.p("M640 250 C760 190 812 124 838 98 L862 98 C890 126 940 192 1060 250 Z", H.monte); o.p("M838 98 L862 98 C872 108 882 122 892 137 L878 131 L870 144 L858 130 L849 146 L840 130 L828 142 L822 124 C829 114 834 104 838 98 Z", H.nieve);
    });
    [[1090, 84, 0.5, 0.5], [600, 84, 0.45, 0.45], [350, 26, 0.5, 0.45]].forEach(([x, y, k, o]) => g.grupo({ class: "nube-va", style: "animation-duration:" + (70 + k * 60) + "s" }, (n) => Escenas.nube(n, x, y, k, H.nube, hora === "dia" ? 0.85 : o)));
    const nuevo = (id, pintar) => { if (tiene(id)) g.grupo({ class: "mejora-calle" + (recien === id ? " recien" : ""), "data-mejora": id }, pintar); };
    const pisos = tiene("castillo") ? 4 : tiene("piso2") ? 2 : tiene("piso1") ? 1 : 0;
    if (tiene("cimientos")) g.grupo({ class: "mejora-calle" + (["cimientos", "piso1", "piso2", "castillo", "oro"].includes(recien) ? " recien" : ""), "data-mejora": "castillo", "data-pisos": pisos }, (o) => castillo(o, 486, 138, pisos, tiene("oro"), pisos < 4));
    nuevo("cerezos", (o) => [[392, 128, 30], [912, 132, 26]].forEach(([x, y, r]) => { o.linea("M" + x + " 170 V" + y, "#4a2a30", 7); Escenas.copa(o, x, y - 8, r, ["#ffc4d4", "#f59ab4", "#ffdfe8"], x); }));
    [[-20, 190, 150], [140, 200, 120], [270, 180, 170], [450, 204, 110], [570, 190, 150], [1010, 192, 120], [1110, 180, 130]].forEach(([x, y, w]) => {
      g.r(x + 12, y + 8, w - 24, 110, H.casas); Escenas.tejado(g, x, y, w, H.tejas);
      for (let k = x + 26; k < x + w - 34; k += 30) g.r(k, y + 24, 13, 16, "#ffcf7a", { opacity: H.ventana });
    });
    nuevo("koinobori", (o) => { o.linea("M612 176 V20", "#5a3a2a", 4); o.c(612, 17, 5, "#ffd766"); [["#2f55a5", 28, 1], ["#c4203b", 52, 0.85], ["#2f9d62", 73, 0.7]].forEach(([c, y, k]) => o.grupo({ transform: "translate(614 " + y + ") scale(" + k + ")" }, (q) => q.grupo({ class: "es-ondea" }, (f) => { f.p("M0 -8 H44 Q56 -9 72 -15 L64 0 L72 15 Q56 9 44 8 H0 Z", c); f.c(8, -2, 4.4, "#fff"); f.c(8, -2, 2, "#170d1e"); f.linea("M20 -7 q6 7 0 14 M30 -7 q6 7 0 14 M40 -7 q6 7 0 14", "rgba(255,255,255,.6)", 1.6); }))); });
    nuevo("guirnalda", (o) => { o.linea("M0 128 Q160 168 320 132 T640 134 T960 130 T1200 134", "#120a24", 2.4); for (let x = 46; x < 1200; x += 92) Escenas.farol(o, x, 138 + Math.sin(x / 50) * 8, 0.34, (x / 92) % 2 > 1 ? "#ffb84d" : "#f0513f"); });
    return s;
  }

  /* ---------- la gente que pasea ---------- */
  const ROPA = [["#c4203b", "#f5dfa3"], ["#2f55a5", "#ffd0d8"], ["#2f9d62", "#fff3c9"], ["#7b48c6", "#f5dfa3"], ["#d8608a", "#2f1257"], ["#3a3550", "#c4203b"], ["#e08a2e", "#4a1020"]];
  function persona(i, clima, hora) {
    const [tela, faja] = ROPA[i % ROPA.length], s = svg("svg", { viewBox: "0 0 44 64", "aria-hidden": "true" }), g = Escenas.pincel(s), pelo = ["#1d1420", "#3a2420", "#56505e"][i % 3];
    g.grupo({ class: "pierna" }, (o) => { o.r(17, 46, 5, 13, "#f0c9a4"); o.r(15, 58, 9, 3, "#5a2a18"); });
    g.grupo({ class: "pierna otra" }, (o) => { o.r(23, 46, 5, 13, "#e0b68e"); o.r(21, 58, 9, 3, "#5a2a18"); });
    g.p("M14 26 Q22 21 30 26 L34 51 Q22 55 10 51 Z", tela); g.r(12.5, 34, 19, 6, faja, { rx: 1.500 }); g.p("M22 23 L18 33 M22 23 L27 33", "none", { stroke: "#fff6df", "stroke-width": 1.6 });
    g.c(22, 16, 7.4, "#f3d2ad"); g.p("M14.500 16 A7.800 7.800 0 0 1 29.800 15 Q26 11 22 12 Q17 12 14.500 16 Z", pelo);
    if (i % 3 === 1) g.c(16, 9.500, 4, pelo);
    if (i % 5 === 3) g.p("M15 10 L13 2 L20 8 M29 10 L31 2 L24 8", "#fffaf0", { stroke: "#c4203b", "stroke-width": 1 });   // lleva máscara de zorro
    const brazo = (d) => g.linea(d, tela, 6);
    if (clima === "lluvia") { brazo("M28 29 L34 31"); g.linea("M34 34 V4", "#5a2a18", 2); g.p("M10 10 Q34 -16 58 10 Q46 6 34 8 Q22 6 10 10 Z", tela, { stroke: "#fff3c9", "stroke-width": 1 }); }
    else if (i % 2 === 0 && hora !== "dia") { brazo("M28 30 L36 38"); g.linea("M36 38 V43", "#5a2a18", 1.5); g.c(36, 48, 11, "#ffb84d", { opacity: 0.28 }); g.e(36, 48, 4.500, 5.500, "#ffcf7a"); }
    else brazo("M28 29 L31 40");
    return s;
  }
  function gato() {
    const s = svg("svg", { viewBox: "0 0 44 64", "aria-hidden": "true" }), g = Escenas.pincel(s);
    g.linea("M9 50 Q0 42 5 32", "#f5ecd9", 4); g.e(20, 49, 13, 7, "#f5ecd9"); g.e(15, 46, 6, 4, "#d9843a"); g.grupo({ class: "pierna" }, (o) => o.r(12, 52, 4, 9, "#f5ecd9")); g.grupo({ class: "pierna otra" }, (o) => o.r(25, 52, 4, 9, "#f5ecd9"));
    g.c(34, 43, 7, "#f5ecd9"); g.p("M28 40 L28 32 L34 37 Z M40 40 L41 32 L35 37 Z", "#d9843a"); g.c(36.500, 42, 1.100, "#170d1e"); g.linea("M29 48 h9", "#c4203b", 2);
    return s;
  }

  function poblar(nivel, clima, hora) {                // una acera por cada fila de locales
    const calle = document.querySelector(".calle"), filas = new Map();
    calle.querySelectorAll(".paseo").forEach((x) => x.remove());
    calle.querySelectorAll(".local").forEach((l) => filas.set(l.offsetTop, l.offsetTop + l.offsetHeight));
    const base = $("juegos").offsetTop, W = calle.clientWidth;
    if (!W) return;
    const cuantos = Math.min(6, 2 + Math.floor(nivel / 3));   // más nivel, más gente
    [...filas.values()].forEach((y, f) => {
      const p = el("div", "paseo");
      p.style.top = base + y + "px";
      p.setAttribute("aria-hidden", "true");
      if (clima === "lluvia") for (let i = 0; i < Math.max(2, W / 230); i++) { const c = el("i", "charco"); c.style.cssText = "left:" + ((i * 230 + 60 + f * 90) % W) + "px;width:" + (70 + (i * 37) % 60) + "px;--i:" + i; p.appendChild(c); }
      const n = Math.ceil(cuantos * Math.min(1, W / 1100));
      for (let i = 0; i < n; i++) {
        const k = i + f * 3, q = el("span", "paseante" + (k % 2 ? " vuelve" : "")), dur = W / (26 + (k * 7) % 17);
        q.style.cssText = "--w:" + W + "px;--d:" + dur.toFixed(0) + "s;--e:-" + ((dur * (i + 0.35)) / n).toFixed(0) + "s;bottom:" + (3 + (k * 5) % 9) + "px;z-index:" + (20 - (k * 5) % 9);
        q.appendChild((k + 1) % 5 === 0 ? gato() : persona(k, clima, hora));
        p.appendChild(q);
      }
      calle.appendChild(p);
    });
  }

  function cubrir(clima) {                             // lluvia o pétalos por delante de todo
    const calle = document.querySelector(".calle");
    calle.querySelectorAll(".tiempo").forEach((x) => x.remove());
    if (clima === "despejado" || reducir) return;
    const t = el("div", "tiempo " + clima);
    t.setAttribute("aria-hidden", "true");
    if (clima === "lluvia") t.append(el("i"), el("i"));
    else for (let i = 0; i < 20; i++) { const p = el("i", "petalo"); p.style.cssText = "left:" + (i * 61) % 104 + "%;--d:" + (11 + (i * 5) % 9) + "s;--e:-" + (i * 3.7) % 19 + "s;--t:" + (0.6 + (i % 5) * 0.16); t.appendChild(p); }
    calle.appendChild(t);
  }

  const etapaDe = (n) => ETAPAS.filter(([min]) => n >= min).length;
  // forzar: { hora, clima } para ver la calle de otra manera (lo usan las pruebas)
  function vestir(nivel, forzar) {
    if (forzar) forzado = forzar;
    const calle = document.querySelector(".calle"), ahora = new Date();
    if (!calle || !$("juegos").children.length) return;
    nivelVisto = nivel || nivelVisto || 1;
    if (!calle.clientWidth) return;                    // se dibuja al entrar en el lobby
    const hora = forzado.hora || horaDe(ahora.getHours()), clima = forzado.clima || climaDe(ahora), etapa = etapaDe(nivelVisto), clave = [hora, clima, nivelVisto, calle.clientWidth, reducir].join();
    if (clave === visto) return;
    const antes = Number(calle.dataset.etapa || -1), recien = antes >= 0 && etapa > antes ? ETAPAS[etapa - 1][1] : "";
    visto = clave;
    calle.dataset.hora = hora;
    calle.dataset.clima = clima;
    calle.dataset.etapa = String(etapa);
    calle.classList.toggle("con-faroles", nivelVisto >= 3);
    calle.style.setProperty("--cielo0", HORAS[hora].cielo[0]);
    HORAS[hora].suelo.forEach((c, i) => calle.style.setProperty("--suelo" + i, c));
    $("calle-cielo").replaceChildren(cielo(hora, (id) => ETAPAS.some(([min, x]) => x === id && nivelVisto >= min), recien));
    let meta = calle.querySelector(".calle-meta");
    if (!meta) { meta = el("p", "calle-meta"); calle.querySelector(".titulo-seccion").after(meta); }
    const sigue = ETAPAS[etapa];
    meta.textContent = sigue ? "En el nivel " + sigue[0] + " tu calle gana " + sigue[2] + "." : "Tu calle está completa.";
    poblar(nivelVisto, clima, hora);
    cubrir(clima);
    if (nivelVisto >= 20 && hora === "noche") fuegosDeCalle(calle); 
  }
  function fuegosDeCalle(calle) {
    const c = chispear($("calle-cielo"), { escala: 1 });
    const uno = () => {
      if (calle.dataset.hora !== "noche") return;
      if (calle.offsetParent && !reducir) fuegoArtificial(c, entre(0.3, 0.9) * calle.clientWidth, entre(20, 70), 210, TONOS_FIESTA[Math.floor(Math.random() * 5)], { n: 44, fuerza: 105, sube: 0.6 });
      calle.fuegos = setTimeout(uno, entre(2600, 6000));
    };
    clearTimeout(calle.fuegos);
    uno();
  }
  let pausaAncho = 0;
  addEventListener("resize", () => { clearTimeout(pausaAncho); pausaAncho = setTimeout(() => vestir(), 250); });
  return { vestir, mejoraDe: (n) => { const e = ETAPAS.find(([min]) => min === n); return e ? e[2] : ""; } };
})();

function construirCalle(juegos, jugador) {
  juegos.forEach((j) => {
    const b = crearLocal({ clave: j.id, nombre: j.nombre, texto: DESCRIPCIONES[j.id] || "Prueba tu suerte en esta mesa.", arte: arteJuego(j.id), alPulsar: () => { sonar("tic"); abrirJuego(j, jugador); } });
    b.dataset.juego = j.id;
    $("juegos").appendChild(b);
  });
  // los dos locales que no son mesas
  const cartas = el("span", "arte arte-gacha");
  cartas.append(...abanico(["fuji", "luna", "zorro9"]));
  $("juegos").appendChild(crearLocal({ id: "cartel-gacha", clave: "gacha", nombre: "Cartas hanafuda", texto: "Abre sobres y completa tu álbum.", arte: cartas, alPulsar: () => { sonar("tic"); abrirGacha(); } }));
  const tendero = el("span", "arte arte-tienda");
  tendero.appendChild(dibujarTanuki());
  $("juegos").appendChild(crearLocal({ id: "local-tienda", clave: "tienda", nombre: "Almacén del tanuki", texto: "Cartas, dados, guantes y amuletos.", arte: tendero, alPulsar: () => { sonar("tic"); abrirTienda($("local-tienda")); } }));
  $("juegos").after(Jefes.portal());
  document.querySelectorAll(".arte-gacha, .arte-tienda").forEach((x) => x.setAttribute("aria-hidden", "true"));
}
