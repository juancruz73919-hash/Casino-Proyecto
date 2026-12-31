"use strict";
/*
  Las cartas hanafuda del gacha, dibujadas en SVG (sin imágenes).
    dibujarHanafuda("luna")  devuelve el dibujo de esa carta
  Para añadir una: una función más en HANAFUDA, con el mismo id que en GachaService.java.
  El lienzo mide 100 × 142. Usa svg() de app.js.
*/
const HF = { papel: "#f5ecd9", negro: "#1c1524", rojo: "#c4203b", vino: "#7d1230", oro: "#e3ad3c", crema: "#fff6df",
             morado: "#5f2f96", lila: "#a585cf", verde: "#2f6a4c", salvia: "#7fa06a", rosa: "#f0a0b4", azul: "#3b5fa3", gris: "#8b8496" };

function hfPincel(capa) {                       // atajos para dibujar: cada uno añade una pieza a la carta
  const add = (etiqueta, atributos, padre) => (padre || capa).appendChild(svg(etiqueta, atributos));
  const p = {
    add,
    fondo: (c) => add("rect", { x: 0, y: 0, width: 100, height: 142, fill: c }),
    disco: (x, y, r, c) => add("circle", { cx: x, cy: y, r, fill: c }),
    forma: (d, c) => add("path", { d, fill: c }),
    trazo: (d, c, ancho, extra) => add("path", { d, fill: "none", stroke: c, "stroke-width": ancho, "stroke-linecap": "round", "stroke-linejoin": "round", ...extra }),
    elipse: (x, y, rx, ry, c, giro) => add("ellipse", { cx: x, cy: y, rx, ry, fill: c, transform: "rotate(" + (giro || 0) + " " + x + " " + y + ")" }),
    flor(x, y, r, c, centro, giro) {            // cinco pétalos redondos
      for (let i = 0; i < 5; i++) {
        const a = ((giro || 0) + i * 72 - 90) * Math.PI / 180;
        p.disco((x + Math.cos(a) * r * 0.55).toFixed(1), (y + Math.sin(a) * r * 0.55).toFixed(1), (r * 0.5).toFixed(1), c);
      }
      p.disco(x, y, r * 0.24, centro || HF.oro);
    },
    crisantemo(x, y, r, c, centro) {
      for (let i = 0; i < 16; i++) add("ellipse", { cx: x, cy: y - r * 0.62, rx: r * 0.15, ry: r * 0.4, fill: c, transform: "rotate(" + i * 22.5 + " " + x + " " + y + ")" });
      p.disco(x, y, r * 0.3, centro);
    },
    hojaArce(x, y, r, c, giro) {
      const g = add("g", { transform: "translate(" + x + " " + y + ") rotate(" + (giro || 0) + ") scale(" + r / 10 + ")" });
      [[0, 10], [52, 9], [-52, 9], [104, 6.5], [-104, 6.5]].forEach(([a, l]) =>
        add("path", { d: "M-2.6 1 Q-3 " + -l * 0.55 + " 0 " + -l + " Q3 " + -l * 0.55 + " 2.6 1 Z", fill: c, transform: "rotate(" + a + ")" }, g));
      add("path", { d: "M0 0 V8", stroke: c, "stroke-width": 1.2, "stroke-linecap": "round" }, g);
    },
    pinos(x, y, r) {                            // una copa de pino: abanico de agujas
      add("path", { d: "M" + (x - r) + " " + y + " A" + r + " " + r + " 0 0 1 " + (x + r) + " " + y + " Z", fill: HF.negro });
      for (let i = 1; i < 10; i++) {
        const a = Math.PI + (i * Math.PI) / 10;
        p.trazo("M" + x + " " + y + " L" + (x + Math.cos(a) * r * 0.9).toFixed(1) + " " + (y + Math.sin(a) * r * 0.9).toFixed(1), HF.verde, 1.5);
      }
    },
    cinta(x, c, texto) {                        // la tira de papel de los poemas
      const g = add("g", { transform: "rotate(7 " + x + " 70)" });
      add("rect", { x: x - 8, y: 30, width: 16, height: 78, fill: c }, g);
      add("rect", { x: x - 5.6, y: 32.4, width: 11.2, height: 73.2, fill: "none", stroke: HF.crema, "stroke-width": 0.7, opacity: 0.7 }, g);
      if (texto) [44, 54, 64, 74, 84, 94].forEach((yy, i) =>
        add("path", { d: "M" + (x - 2.4 + (i % 2)) + " " + yy + " q3 2 1 5 q-2 2 1 3", stroke: HF.crema, "stroke-width": 1.3, fill: "none", "stroke-linecap": "round" }, g));
    },
    pasto(x, y, alto, giro, c) {                // una espiga de susuki
      const g = add("g", { transform: "translate(" + x + " " + y + ") rotate(" + giro + ")" });
      add("path", { d: "M0 0 Q2 " + -alto / 2 + " 0 " + -alto, stroke: c, "stroke-width": 1.4, fill: "none" }, g);
      for (let i = 0; i < 6; i++) add("path", { d: "M0 " + (-alto * 0.62 - i * 2.6) + " q" + (3 + i * 0.4) + " -3 " + (9 - i * 0.7) + " " + (-9 - i * 0.6), stroke: c, "stroke-width": 1.4, "stroke-linecap": "round", fill: "none" }, g);
    },
    sauce(x, largo) {                           // una rama colgante
      p.trazo("M" + x + " 0 Q" + (x + 3) + " " + largo / 2 + " " + x + " " + largo, HF.verde, 1.3);
      for (let y = 8; y < largo; y += 7) { p.elipse(x - 3, y, 1.6, 4.6, HF.salvia, 32); p.elipse(x + 5, y + 3, 1.6, 4.6, HF.verde, -32); }
    },
    hojaPaulonia(x, y, r, c, giro) {
      const g = add("g", { transform: "translate(" + x + " " + y + ") rotate(" + (giro || 0) + ") scale(" + r / 20 + ")" });
      add("path", { d: "M0 14 C-22 16 -24 -4 -13 -8 C-11 -17 -3 -18 0 -22 C3 -18 11 -17 13 -8 C24 -4 22 16 0 14 Z", fill: c }, g);
      add("path", { d: "M0 14 V-15 M0 6 L-12 -2 M0 6 L12 -2", stroke: HF.papel, "stroke-width": 1, fill: "none", opacity: 0.55 }, g);
    },
    floresPaulonia(x, y) {
      p.trazo("M" + x + " " + y + " V" + (y - 34), HF.negro, 1.4);
      [[0, -34], [-5, -27], [5, -25], [-6, -18], [6, -16], [-4, -9], [5, -7]].forEach(([dx, dy]) => p.elipse(x + dx, y + dy, 3, 4.6, HF.morado, dx * 5));
    },
    iris(x, y, r) {
      p.elipse(x - r * 0.6, y + r * 0.35, r * 0.34, r * 0.8, HF.morado, 48);
      p.elipse(x + r * 0.6, y + r * 0.35, r * 0.34, r * 0.8, HF.morado, -48);
      p.elipse(x, y - r * 0.35, r * 0.36, r * 0.8, HF.lila, 0);
      p.elipse(x, y + r * 0.6, r * 0.38, r * 0.75, HF.morado, 0);
      p.elipse(x, y + r * 0.4, r * 0.13, r * 0.4, HF.oro, 0);
    },
    mariposa(x, y, r, giro, c) {
      const g = add("g", { transform: "translate(" + x + " " + y + ") rotate(" + giro + ") scale(" + r / 14 + ")" });
      [1, -1].forEach((l) => {
        add("path", { d: "M0 0 C" + 4 * l + " -15 " + 19 * l + " -15 " + 15 * l + " -2 C" + 13 * l + " 3 " + 5 * l + " 3 0 0 Z", fill: c }, g);
        add("path", { d: "M0 1 C" + 5 * l + " 3 " + 13 * l + " 5 " + 9 * l + " 12 C" + 5 * l + " 14 " + 1 * l + " 7 0 1 Z", fill: HF.oro }, g);
        add("circle", { cx: 10 * l, cy: -6, r: 2.2, fill: HF.crema }, g);
        add("path", { d: "M0 -6 Q" + 3 * l + " -13 " + 6 * l + " -14", stroke: HF.negro, "stroke-width": 0.9, fill: "none" }, g);
      });
      add("ellipse", { cx: 0, cy: 1, rx: 1.5, ry: 8, fill: HF.negro }, g);
    },
    ganso(x, y, e) {
      p.forma("M" + x + " " + y + " q" + 7 * e + " " + -9 * e + " " + 17 * e + " " + -8 * e + " q" + -7 * e + " " + 3 * e + " " + -9 * e + " " + 8 * e
        + " q" + 8 * e + " " + 0 + " " + 13 * e + " " + 6 * e + " q" + -9 * e + " " + -1 * e + " " + -15 * e + " " + 0
        + " q" + -9 * e + " " + 1 * e + " " + -17 * e + " " + -3 * e + " q" + 6 * e + " " + -3 * e + " " + 11 * e + " " + -3 * e + " Z", HF.negro);
    },
  };
  return p;
}

const HANAFUDA = {
  /* ---- Las cinco luces ---- */
  grulla(p) {
    p.fondo(HF.papel);
    p.disco(68, 42, 30, HF.rojo);
    p.pinos(18, 128, 26); p.pinos(56, 142, 30); p.pinos(92, 130, 24);
    p.trazo("M47 104 V124 M55 104 V124", HF.negro, 1.8);
    p.forma("M70 84 C82 88 86 98 84 108 C74 108 64 104 60 96 Z", HF.negro);
    p.forma("M30 82 C40 72 62 74 76 90 C66 108 42 110 32 98 C28 93 27 87 30 82 Z", HF.crema);
    p.trazo("M52 86 C62 84 70 88 74 94 M46 94 C56 92 64 95 69 100", HF.gris, 1.1);
    p.trazo("M34 88 C18 74 40 62 32 46", HF.crema, 6.5);
    p.trazo("M33 58 C36 54 34 50 32 46", HF.negro, 6.5);
    p.disco(31, 42, 5.6, HF.crema); p.elipse(31, 37.6, 4.4, 2.4, HF.rojo); p.disco(29, 42, 1, HF.negro);
    p.forma("M26 40 L10 44 L26 45.5 Z", HF.oro);
  },
  telon(p) {
    p.fondo(HF.papel);
    [[10, 12, 13], [34, 8, 14], [60, 13, 13], [86, 8, 14], [20, 34, 13], [47, 34, 14], [75, 34, 14], [97, 32, 11], [6, 54, 12], [33, 57, 12], [62, 57, 12], [89, 55, 12]]
      .forEach(([x, y, r], i) => p.flor(x, y, r, i % 3 === 0 ? HF.rojo : HF.rosa, HF.crema, i * 17));
    p.forma("M0 80 Q25 98 50 80 Q75 98 100 80 V142 H0 Z", HF.negro);
    p.forma("M0 86 Q25 104 50 86 Q75 104 100 86 V142 H0 Z", HF.rojo);
    [0, 25, 50, 75].forEach((x) => p.forma("M" + (x + 5) + " 98 h10 l-1 44 h-8 Z", HF.crema));
    p.trazo("M0 82 Q25 100 50 82 Q75 100 100 82", HF.oro, 2.6);
    [0, 50, 100].forEach((x) => { p.disco(x, 82, 5, HF.oro); p.trazo("M" + x + " 87 V104", HF.oro, 2); });
    [25, 75].forEach((x) => p.crisantemo(x, 122, 11, HF.oro, HF.vino));
  },
  luna(p) {
    p.fondo(HF.rojo);
    p.disco(50, 52, 37, HF.crema);
    p.forma("M0 104 C22 84 60 78 100 98 V142 H0 Z", HF.negro);
    [[12, 102, 30, -14], [26, 96, 36, -4], [44, 92, 30, 10], [63, 92, 36, -8], [80, 95, 30, 12], [92, 99, 26, 2]].forEach(([x, y, a, g]) => p.pasto(x, y, a, g, HF.negro));
    [[20, 128, 24, -10], [48, 124, 26, 6], [74, 126, 24, -4]].forEach(([x, y, a, g]) => p.pasto(x, y, a, g, HF.gris));
  },
  viajero(p) {
    p.fondo(HF.papel);
    p.forma("M0 0 H100 V54 C70 66 30 40 0 58 Z", HF.negro);
    for (let i = -6; i < 14; i++) p.trazo("M" + i * 10 + " 0 l-26 142", HF.gris, 0.7, { opacity: 0.6 });
    p.sauce(84, 74); p.sauce(96, 96); p.sauce(72, 44);
    p.forma("M0 122 C26 110 52 132 100 114 V142 H0 Z", HF.azul);
    p.trazo("M4 130 C28 120 50 140 90 124 M20 139 C44 130 62 142 98 131", HF.crema, 1.4);
    p.forma("M34 78 L58 78 L66 120 C54 126 36 126 26 120 Z", HF.rojo);
    p.forma("M42 78 L50 78 L47 122 L42 122 Z", HF.vino);
    p.trazo("M32 104 C44 108 54 108 62 104", HF.oro, 3.4);
    p.trazo("M46 50 V92", HF.negro, 2);
    p.forma("M8 66 C14 34 78 34 84 66 C74 60 66 60 59 66 C54 61 38 61 33 66 C26 60 18 60 8 66 Z", HF.oro);
    p.trazo("M46 42 L33 66 M46 42 L59 66 M46 42 L20 61 M46 42 L72 61", HF.vino, 1.2);
    p.disco(46, 41, 2.6, HF.vino);
  },
  fenix(p) {
    p.fondo(HF.oro);
    p.disco(50, 40, 33, HF.crema);
    p.trazo("M54 62 C84 74 90 96 76 116", HF.rojo, 6); p.trazo("M52 66 C70 82 70 104 54 120", HF.morado, 6); p.trazo("M48 66 C50 86 44 106 30 116", HF.verde, 6);
    [[76, 116, HF.rojo], [54, 120, HF.morado], [30, 116, HF.verde]].forEach(([x, y, c]) => { p.disco(x, y, 8, c); p.disco(x, y, 5, HF.oro); p.disco(x, y, 2.4, HF.negro); });
    p.forma("M50 54 C68 54 88 36 94 12 C76 16 58 28 50 44 Z", HF.vino); p.forma("M50 54 C64 50 80 38 86 20 C72 24 58 34 50 46 Z", HF.rojo);
    p.forma("M46 54 C28 52 10 34 4 12 C22 16 38 28 46 44 Z", HF.vino); p.forma("M46 54 C32 50 18 38 12 20 C26 24 38 34 46 46 Z", HF.rojo);
    p.elipse(49, 56, 10, 15, HF.rojo); p.elipse(49, 60, 6, 9, HF.crema);
    p.trazo("M48 46 C46 36 52 34 49 26", HF.rojo, 6.5);
    p.disco(48, 24, 5.4, HF.rojo); p.disco(46.6, 23.4, 1.2, HF.negro);
    p.forma("M43.4 23 L34 27 L43.6 27.4 Z", HF.negro);
    p.trazo("M50 19 C52 12 58 12 59 8 M52 20 C56 15 62 17 64 13", HF.morado, 2);
    p.hojaPaulonia(12, 134, 18, HF.negro, -14); p.hojaPaulonia(88, 136, 18, HF.negro, 14); p.hojaPaulonia(50, 144, 15, HF.verde);
  },
  /* ---- Animales y objetos ---- */
  ruisenor(p) {
    p.fondo(HF.papel);
    p.forma("M0 0 H100 V24 C66 38 30 12 0 30 Z", HF.rojo);
    p.trazo("M-4 142 C22 118 20 96 48 84 C66 76 74 62 104 56", HF.negro, 7); p.trazo("M34 94 C30 74 18 64 14 48 M66 76 C74 90 86 96 94 112", HF.negro, 3.6);
    [[14, 46, 10], [28, 66, 9], [90, 110, 10], [78, 94, 8], [88, 62, 9], [18, 112, 9], [52, 104, 8]].forEach(([x, y, r], i) => p.flor(x, y, r, i % 2 ? HF.rosa : HF.rojo, HF.crema, i * 20));
    p.forma("M36 66 C40 50 60 46 68 56 L90 46 L80 62 C70 80 44 84 36 66 Z", HF.salvia);
    p.forma("M42 70 C48 78 62 76 68 68 C58 70 50 70 42 70 Z", HF.crema); p.forma("M52 60 C62 58 72 62 78 58 C72 70 58 72 52 60 Z", HF.verde);
    p.disco(43, 58, 9, HF.salvia); p.disco(40, 56, 1.6, HF.negro); p.forma("M34 57 L24 60 L35 62 Z", HF.oro);
    p.trazo("M54 78 V86 M60 77 V84", HF.negro, 1.4);
  },
  puente(p) {
    p.fondo(HF.papel);
    p.forma("M0 92 H100 V142 H0 Z", HF.azul);
    p.trazo("M4 132 q10 -5 20 0 t20 0 t20 0 t20 0 M-6 104 q10 -5 20 0 t20 0", HF.crema, 1.2, { opacity: 0.7 });
    [[14, 100], [30, 88], [47, 96], [66, 84], [84, 92]].forEach(([x, y]) => [-1, 0, 1].forEach((d) => p.forma("M" + (x + d * 3) + " " + y + " l" + (d * 7 - 1.8) + " -58 l4 58 Z", d ? HF.verde : HF.salvia)));
    [[14, 34, 11], [47, 28, 12], [84, 26, 11], [30, 54, 9], [66, 52, 10]].forEach(([x, y, r]) => p.iris(x, y, r));
    [["M-4 124 L42 102 L48 110 L2 134 Z"], ["M40 100 L78 118 L72 127 L36 109 Z"], ["M70 118 L106 96 V107 L78 127 Z"]].forEach(([d]) => { p.forma(d, HF.oro); p.trazo(d, HF.negro, 1.4); });
    p.trazo("M2 129 L45 106 M38 104.5 L75 122.5 M74 122.5 L106 101", HF.vino, 1);
  },
  mariposas(p) {
    p.fondo(HF.papel);
    p.forma("M0 0 H100 V20 C64 36 34 8 0 26 Z", HF.oro);
    [[18, 112, 24], [82, 112, -24], [50, 98, 0]].forEach(([x, y, g]) => p.elipse(x, y, 11, 26, HF.negro, g));
    [[8, 134, 40], [92, 134, -40]].forEach(([x, y, g]) => p.elipse(x, y, 10, 24, HF.verde, g));
    [[50, 120, 27, HF.rojo], [50, 118, 20, HF.rosa], [50, 117, 13, HF.rojo]].forEach(([x, y, r, c]) => { for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; p.disco((x + Math.cos(a) * r * 0.62).toFixed(1), (y + Math.sin(a) * r * 0.5).toFixed(1), r * 0.42, c); } });
    p.disco(50, 117, 5, HF.oro);
    p.mariposa(33, 54, 20, -16, HF.morado); p.mariposa(74, 72, 15, 20, HF.rojo);
  },
  gansos(p) {
    p.fondo(HF.papel);
    p.forma("M0 0 H100 V30 C70 46 34 20 0 38 Z", HF.morado);
    p.forma("M0 96 C30 76 66 82 100 104 V142 H0 Z", HF.negro);
    p.ganso(42, 34, 1.2); p.ganso(70, 56, 1.05); p.ganso(34, 74, 0.95);
    [[14, 122, 28, -8], [38, 118, 30, 4], [64, 122, 30, -6], [86, 130, 26, 8]].forEach(([x, y, a, g]) => p.pasto(x, y, a, g, HF.oro));
  },
  sake(p) {
    p.fondo(HF.papel);
    p.forma("M0 0 H100 V34 C70 22 30 46 0 28 Z", HF.negro);
    [[18, 118, 40], [84, 116, -40], [50, 128, 0]].forEach(([x, y, g]) => p.elipse(x, y, 9, 22, HF.verde, g));
    p.crisantemo(22, 104, 21, HF.oro, HF.vino); p.crisantemo(78, 102, 21, HF.rojo, HF.oro); p.crisantemo(50, 122, 19, HF.oro, HF.vino);
    p.forma("M20 46 H80 C80 68 66 78 50 78 C34 78 20 68 20 46 Z", HF.rojo); p.forma("M41 77 H59 L63 86 H37 Z", HF.vino);
    p.elipse(50, 46, 30, 6.5, HF.vino); p.elipse(50, 46.6, 25, 4.4, HF.oro);
    p.crisantemo(50, 63, 9.5, HF.crema, HF.oro);
  },
  /* ---- Flores y cintas ---- */
  pino(p) {
    p.fondo(HF.papel);
    p.forma("M0 0 H100 V22 C60 34 30 10 0 26 Z", HF.rojo);
    p.trazo("M52 142 C46 116 62 100 50 78 C44 66 52 54 56 46", HF.vino, 7); p.trazo("M52 98 C36 94 28 88 20 90 M54 74 C68 70 74 74 84 70", HF.vino, 4);
    p.pinos(56, 50, 24); p.pinos(18, 92, 19); p.pinos(84, 74, 18); p.pinos(28, 134, 22); p.pinos(80, 128, 21);
  },
  ciruelo(p) {
    p.fondo(HF.papel);
    p.trazo("M20 146 C28 110 14 88 40 64 C54 50 46 30 58 -4", HF.negro, 7); p.trazo("M30 82 C52 86 62 74 86 78 M47 50 C62 46 72 36 92 34 M24 108 C12 104 8 96 2 92", HF.negro, 3.4);
    [[86, 78, 11], [64, 80, 9], [92, 34, 10], [72, 40, 8], [52, 14, 9], [6, 92, 9], [30, 122, 9], [30, 62, 9]].forEach(([x, y, r], i) => p.flor(x, y, r, i % 3 ? HF.rojo : HF.rosa, HF.oro, i * 25));
    p.cinta(56, HF.rojo, true);
  },
  cerezo(p) {
    p.fondo(HF.papel);
    [[12, 16, 14], [40, 10, 14], [70, 18, 14], [95, 8, 13], [24, 40, 13], [88, 42, 14], [8, 128, 14], [36, 124, 14], [66, 130, 14], [94, 122, 14], [14, 98, 12], [86, 92, 13], [84, 68, 10], [14, 68, 11]]
      .forEach(([x, y, r], i) => p.flor(x, y, r, i % 4 === 1 ? HF.rojo : HF.rosa, HF.crema, i * 19));
    p.cinta(50, HF.rojo, true);
  },
  glicinia(p) {
    p.fondo(HF.papel);
    p.trazo("M-4 12 C30 2 62 22 104 8", HF.negro, 6);
    [[14, 20, 9], [36, 16, 13], [60, 20, 11], [84, 16, 12]].forEach(([x, y0, n], k) => {
      for (let i = 0; i < n; i++) { const w = 7.5 * (1 - i / n) + 1; p.elipse(x - w, y0 + i * 8, w * 0.7 + 1, 4.8, k % 2 ? HF.morado : HF.negro, -20); p.elipse(x + w, y0 + i * 8 + 3, w * 0.7 + 1, 4.8, k % 2 ? HF.lila : HF.morado, 20); }
    });
    [[8, 10, 30], [48, 8, -30], [74, 14, 35], [96, 6, -30]].forEach(([x, y, g]) => p.elipse(x, y, 5, 11, HF.verde, g));
  },
  susuki(p) {
    p.fondo(HF.papel);
    p.disco(72, 34, 17, HF.oro);
    p.forma("M0 82 C34 60 68 68 100 90 V142 H0 Z", HF.negro);
    [[8, 84, 34, -16], [24, 78, 40, -6], [42, 74, 36, 6], [60, 74, 34, -10], [80, 80, 34, 8], [94, 88, 28, 0]].forEach(([x, y, a, g]) => p.pasto(x, y, a, g, HF.negro));
    [[16, 122, 32, -8], [40, 112, 34, 6], [62, 116, 32, -4], [86, 124, 30, 8]].forEach(([x, y, a, g]) => p.pasto(x, y, a, g, HF.crema));
  },
  arce(p) {
    p.fondo(HF.papel);
    p.trazo("M104 20 C70 28 60 60 30 74 C16 82 8 110 -4 120", HF.negro, 5);
    [[20, 24, 19, -20, HF.rojo], [56, 18, 18, 24, HF.oro], [86, 40, 20, 60, HF.rojo], [18, 68, 18, -50, HF.oro], [80, 80, 18, 100, HF.vino], [24, 112, 21, 200, HF.rojo], [58, 122, 19, 150, HF.oro], [88, 118, 19, 170, HF.rojo]].forEach((a) => p.hojaArce(a[0], a[1], a[2], a[4], a[3]));
    p.cinta(50, HF.morado, false);
  },
  sauce(p) {
    p.fondo(HF.papel);
    p.forma("M0 0 H100 V16 C70 30 30 4 0 20 Z", HF.negro);
    [[10, 118], [26, 84], [42, 128], [60, 72], [76, 112], [92, 90]].forEach(([x, l]) => p.sauce(x, l));
    p.forma("M0 130 C30 120 60 140 100 126 V142 H0 Z", HF.rojo);
    p.cinta(52, HF.rojo, false);
  },
  paulonia(p) {
    p.fondo(HF.papel);
    p.forma("M0 0 H100 V18 C64 32 36 6 0 22 Z", HF.oro);
    p.floresPaulonia(50, 84); p.floresPaulonia(24, 90); p.floresPaulonia(76, 90);
    p.hojaPaulonia(24, 112, 25, HF.negro, -10); p.hojaPaulonia(76, 112, 25, HF.negro, 10); p.hojaPaulonia(50, 124, 24, HF.verde);
  },
};

function dibujarHanafuda(id) {
  const s = svg("svg", { viewBox: "0 0 100 142", class: "hanafuda", preserveAspectRatio: "xMidYMid slice", "aria-hidden": "true" });
  (HANAFUDA[id] || HANAFUDA.pino)(hfPincel(s));
  return s;
}
