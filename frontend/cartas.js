"use strict";
/*
  Las cartas que completan el álbum: el resto de la baraja hanafuda y las series de los espíritus y
  de la noche de casino. Se dibujan igual que las de hanafuda.js, con el mismo pincel (p) y colores (HF).
*/
(() => {
  /* ---------- piezas que se repiten ---------- */
  const cielo = (p, c) => p.forma("M0 0 H100 V24 C68 38 34 10 0 28 Z", c);              // la nube de color de arriba
  const cielo2 = (p, c) => p.forma("M0 0 H100 V30 C72 14 40 42 0 20 Z", c);
  const suelo = (p, y, c) => p.forma("M0 " + y + " C26 " + (y - 14) + " 62 " + (y + 10) + " 100 " + (y - 6) + " V142 H0 Z", c);
  const lisa = (p, x, c) => p.cinta(x, c, false);
  const copos = (p, lista) => lista.forEach(([x, y, r]) => p.disco(x, y, r || 1.8, HF.crema));
  const espejo = (p, dibujar) => [1, -1].forEach(dibujar);

  function peonia(p, x, y, r, c1, c2) {
    [[r, c1], [r * 0.74, c2], [r * 0.48, c1]].forEach(([k, c], vuelta) => {
      for (let i = 0; i < 8; i++) {
        const a = (i + vuelta / 2) * Math.PI / 4;
        p.disco((x + Math.cos(a) * k * 0.62).toFixed(1), (y + Math.sin(a) * k * 0.55).toFixed(1), (k * 0.42).toFixed(1), c);
      }
    });
    p.disco(x, y, r * 0.18, HF.oro);
  }
  const hojasPeonia = (p, lista, c) => lista.forEach(([x, y, g]) => p.elipse(x, y, 8, 20, c || HF.negro, g));

  function trebol(p, x, y, alto, giro, flor, tallo) {        // una rama de hagi: hojas de tres en tres y florecitas
    const g = p.add("g", { transform: "translate(" + x + " " + y + ") rotate(" + giro + ")" });
    p.add("path", { d: "M0 0 Q6 " + -alto / 2 + " -2 " + -alto, stroke: tallo, "stroke-width": 1.8, fill: "none" }, g);
    for (let i = 0; i < alto / 13; i++) {
      const yy = -8 - i * 13, l = i % 2 ? 1 : -1;
      [[0, -5], [-4, 1.5], [4, 1.5]].forEach(([dx, dy]) => p.add("ellipse", { cx: l * 9 + dx, cy: yy + dy, rx: 3.1, ry: 4.4, fill: tallo }, g));
      [[-l * 6, yy - 3], [-l * 9, yy + 2], [-l * 4, yy + 4]].forEach(([a, b]) => p.add("circle", { cx: a, cy: b, r: 2.3, fill: flor }, g));
    }
  }

  function racimo(p, x, y0, n, c1, c2) {                     // un racimo de glicinia
    for (let i = 0; i < n; i++) {
      const w = 7.5 * (1 - i / n) + 1;
      p.elipse(x - w, y0 + i * 8, w * 0.7 + 1, 4.8, c1, -20);
      p.elipse(x + w, y0 + i * 8 + 3, w * 0.7 + 1, 4.8, c2, 20);
    }
  }

  function hojasIris(p, lista) {
    lista.forEach(([x, y, alto]) => [-1, 0, 1].forEach((d) =>
      p.forma("M" + (x + d * 3) + " " + y + " l" + (d * 7 - 1.8) + " " + -alto + " l4 " + alto + " Z", d ? HF.verde : HF.salvia)));
  }

  function rama(p, d, ancho, c) { p.trazo(d, c || HF.negro, ancho); }

  function pasto(p, lista, c) { lista.forEach(([x, y, a, g]) => p.pasto(x, y, a, g, c)); }

  function destello(p, x, y, r, c) {
    p.forma("M" + x + " " + (y - r) + " Q" + x + " " + y + " " + (x + r) + " " + y + " Q" + x + " " + y + " " + x + " " + (y + r) + " Q" + x + " " + y + " " + (x - r) + " " + y + " Q" + x + " " + y + " " + x + " " + (y - r) + " Z", c);
  }

  function rayos(p, x, y, r, n, c) {
    for (let i = 0; i < n; i++) {
      const a = (i * 2 * Math.PI) / n, b = a + Math.PI / n;
      p.forma("M" + x + " " + y + " L" + (x + Math.cos(a) * r).toFixed(1) + " " + (y + Math.sin(a) * r).toFixed(1) + " L" + (x + Math.cos(b) * r).toFixed(1) + " " + (y + Math.sin(b) * r).toFixed(1) + " Z", c);
    }
  }

  const olas = (p, y, c) => { for (let i = -1; i < 6; i++) p.trazo("M" + (i * 20 + (y % 20 ? 10 : 0)) + " " + y + " q5 -9 10 0 q5 -9 10 0", c, 1.4); };

  Object.assign(HANAFUDA, {
    /* ================= Animales ================= */
    cuco(p) {
      p.fondo(HF.papel);
      p.forma("M0 0 H100 V20 C74 8 36 30 0 14 Z", HF.rojo);
      p.disco(22, 32, 13, HF.oro); p.disco(17, 28, 11.5, HF.papel);
      racimo(p, 14, 74, 8, HF.negro, HF.morado); racimo(p, 88, 82, 7, HF.morado, HF.lila); racimo(p, 62, 104, 5, HF.negro, HF.morado); racimo(p, 38, 108, 4, HF.morado, HF.lila);
      rama(p, "M-4 72 C22 62 50 96 104 74", 4);
      p.forma("M26 52 C36 44 50 46 58 54 C64 60 74 62 88 58 C76 70 62 72 52 68 C40 68 30 62 26 52 Z", HF.gris);
      p.forma("M34 58 C42 66 52 68 60 65 C52 60 42 58 34 58 Z", HF.crema);
      p.forma("M44 50 C48 34 62 28 78 32 C70 42 62 52 54 56 Z", HF.negro); p.forma("M42 54 C32 60 24 72 26 84 C38 78 48 68 52 60 Z", HF.negro);
      p.disco(28, 50, 6, HF.gris); p.disco(26.4, 49, 1.3, HF.rojo); p.forma("M23 48 L14 46 L23 52 Z", HF.oro);
    },
    jabali(p) {
      p.fondo(HF.papel);
      cielo(p, HF.rojo);
      trebol(p, 78, 122, 86, 8, HF.rojo, HF.verde); trebol(p, 58, 122, 82, -4, HF.rosa, HF.verde); suelo(p, 128, HF.oro);
      p.forma("M14 106 C12 82 30 70 54 72 C76 72 90 84 90 104 C90 116 82 120 74 120 L30 120 C20 120 15 114 14 106 Z", HF.vino);
      p.trazo("M34 74 L30 66 M42 72 L39 63 M50 71 L49 62 M58 72 L59 63 M66 74 L69 66", HF.negro, 2.4);
      p.trazo("M40 84 q8 -4 16 0 M36 94 q12 -5 24 0 M62 90 q8 -4 16 1", HF.rosa, 1.2, { opacity: 0.6 });
      p.forma("M20 86 C12 92 5 100 5 106 C6 112 16 113 24 110 C32 106 34 92 20 86 Z", HF.negro);
      p.elipse(7, 107, 3.2, 4.4, HF.rosa); p.disco(20, 97, 1.8, HF.oro); p.forma("M12 111 C10 104 13 101 16 100 C16 105 16 108 16 111 Z", HF.crema);
      p.forma("M27 87 L30 75 L36 88 Z", HF.negro);
      p.trazo("M30 119 V130 M40 120 V131 M66 120 V131 M76 119 V130", HF.negro, 5); p.trazo("M89 98 q8 -4 5 -11", HF.negro, 2);
    },
    ciervo(p) {
      p.fondo(HF.papel);
      cielo2(p, HF.oro);
      suelo(p, 122, HF.negro);
      [[16, 36, 17, -20, HF.rojo], [84, 44, 17, 40, HF.rojo], [88, 82, 14, 100, HF.oro], [12, 72, 13, -70, HF.vino], [58, 22, 13, 20, HF.vino], [10, 108, 14, 200, HF.oro], [92, 114, 13, 150, HF.rojo]].forEach((a) => p.hojaArce(a[0], a[1], a[2], a[4], a[3]));
      p.trazo("M38 88 L36 128 M44 92 L46 128 M66 92 L64 128 M72 88 L74 128", HF.vino, 4);
      p.forma("M32 78 C40 70 60 74 74 72 C82 76 80 94 72 98 C60 102 46 100 38 96 C31 92 29 84 32 78 Z", HF.vino);
      p.forma("M32 84 C27 72 29 62 33 54 L43 56 C43 66 46 72 50 78 Z", HF.vino);
      p.forma("M28 48 C32 42 42 44 44 50 C46 56 41 61 35 60 L22 58 C20 55 24 50 28 48 Z", HF.vino);
      p.disco(33, 51, 1.5, HF.crema); p.disco(22.5, 56.5, 1.8, HF.negro); p.elipse(46, 47, 2.4, 6.5, HF.vino, 62);
      p.trazo("M37 44 C35 34 27 34 27 23 M31 34 L22 31 M41 44 C43 34 51 34 50 22 M47 33 L56 30", HF.negro, 2.2);
      [[46, 82], [55, 80], [64, 80], [50, 90], [60, 89], [70, 87], [40, 80]].forEach(([x, y]) => p.disco(x, y, 1.9, HF.crema));
      p.forma("M76 76 C82 72 84 78 80 83 Z", HF.crema);
    },
    golondrina(p) {
      p.fondo(HF.papel);
      p.forma("M0 0 H100 V20 C60 38 40 6 0 22 Z", HF.oro);
      p.sauce(90, 118); p.sauce(76, 84); p.sauce(10, 96); p.sauce(24, 58);
      suelo(p, 130, HF.rojo);
      p.forma("M36 74 C46 56 66 44 90 42 C82 58 66 72 50 82 Z", HF.negro); p.forma("M40 78 C26 84 14 96 10 114 C28 108 44 98 54 86 Z", HF.negro);
      p.forma("M28 62 C38 60 54 74 62 88 C70 98 80 104 90 118 C80 114 72 110 68 108 C70 114 72 122 72 130 C62 116 54 104 44 94 C34 84 26 74 28 62 Z", HF.azul);
      p.forma("M30 68 C34 76 42 86 50 94 C48 84 40 74 30 68 Z", HF.crema);
      p.disco(30, 62, 7.5, HF.azul); p.forma("M23.5 65 C26 70 32 70 35 66 C31 64 27 64 23.5 65 Z", HF.rojo); p.disco(27.6, 60, 1.3, HF.crema); p.forma("M23 59 L14 60 L23 63.5 Z", HF.negro);
    },

    /* ================= Cintas ================= */
    pino_cinta(p) {
      p.fondo(HF.papel);
      cielo2(p, HF.negro);
      rama(p, "M88 146 C92 112 74 96 84 64 C88 50 80 38 84 26", 6, HF.vino);
      p.pinos(82, 44, 20); p.pinos(18, 74, 19); p.pinos(86, 92, 18); p.pinos(20, 126, 24); p.pinos(78, 136, 22);
      p.cinta(50, HF.rojo, true);
    },
    glicinia_cinta(p) {
      p.fondo(HF.papel);
      rama(p, "M-4 8 C30 20 66 2 104 14", 5);
      racimo(p, 14, 18, 12, HF.morado, HF.lila); racimo(p, 84, 20, 13, HF.negro, HF.morado); racimo(p, 36, 16, 8, HF.negro, HF.morado); racimo(p, 66, 16, 7, HF.morado, HF.lila);
      lisa(p, 50, HF.rojo);
    },
    iris_cinta(p) {
      p.fondo(HF.papel);
      p.forma("M0 116 H100 V142 H0 Z", HF.azul); olas(p, 128, HF.crema);
      hojasIris(p, [[16, 122, 66], [36, 126, 56], [68, 126, 58], [86, 122, 68]]);
      p.iris(14, 46, 13); p.iris(84, 42, 14); p.iris(32, 66, 9);
      lisa(p, 52, HF.rojo);
    },
    peonia_cinta(p) {
      p.fondo(HF.papel);
      cielo(p, HF.verde);
      hojasPeonia(p, [[14, 74, 40], [88, 82, -36], [22, 124, 60], [80, 130, -60], [50, 134, 0]]);
      peonia(p, 22, 98, 20, HF.rojo, HF.rosa); peonia(p, 80, 62, 18, HF.rosa, HF.rojo); peonia(p, 82, 112, 17, HF.rojo, HF.rosa);
      lisa(p, 50, HF.azul);
    },
    trebol_cinta(p) {
      p.fondo(HF.papel);
      cielo2(p, HF.oro);
      trebol(p, 18, 146, 112, 4, HF.rojo, HF.negro); trebol(p, 84, 146, 118, -6, HF.rosa, HF.negro); trebol(p, 34, 146, 60, 10, HF.rojo, HF.verde); trebol(p, 68, 146, 52, -10, HF.rosa, HF.verde);
      lisa(p, 50, HF.rojo);
    },
    crisantemo_cinta(p) {
      p.fondo(HF.papel);
      cielo(p, HF.negro);
      [[16, 112, 50], [86, 108, -50], [30, 132, 20], [74, 134, -20]].forEach(([x, y, g]) => p.elipse(x, y, 8, 19, HF.verde, g));
      p.crisantemo(20, 62, 18, HF.oro, HF.vino); p.crisantemo(82, 74, 19, HF.oro, HF.rojo); p.crisantemo(24, 114, 18, HF.rojo, HF.oro); p.crisantemo(80, 120, 17, HF.oro, HF.vino);
      lisa(p, 50, HF.azul);
    },

    /* ================= Flores ================= */
    pino_nieve(p) {
      p.fondo(HF.azul);
      copos(p, [[12, 14], [34, 24, 1.4], [58, 10], [80, 26, 1.4], [92, 8], [20, 52, 1.4], [90, 58], [50, 40, 1.4], [6, 82], [70, 78, 1.4]]);
      rama(p, "M50 146 C44 120 60 104 48 84 C42 70 50 60 52 52", 7);
      [[52, 56, 25], [20, 94, 20], [82, 92, 20], [30, 132, 23], [76, 134, 23]].forEach(([x, y, r]) => { p.pinos(x, y, r); p.trazo("M" + (x - r * 0.82) + " " + (y - r * 0.55) + " A" + r + " " + r + " 0 0 1 " + (x + r * 0.82) + " " + (y - r * 0.55), HF.crema, 4.6); });
      p.forma("M0 134 C30 126 66 140 100 130 V142 H0 Z", HF.crema);
    },
    ciruelo_blanco(p) {
      p.fondo(HF.rojo);
      rama(p, "M84 146 C78 112 92 92 64 70 C48 58 56 34 40 -4", 7); rama(p, "M78 94 C58 100 44 90 18 98 M54 58 C38 58 30 46 8 48 M82 114 C92 108 94 98 100 92", 3.4);
      [[18, 96, 11], [42, 92, 9], [10, 48, 11], [32, 52, 8], [46, 16, 11], [72, 76, 9], [94, 94, 9], [76, 126, 10], [84, 40, 9]].forEach(([x, y, r], i) => p.flor(x, y, r, HF.crema, HF.oro, i * 23));
      [[28, 34], [62, 44], [30, 78], [90, 66]].forEach(([x, y]) => p.disco(x, y, 2.6, HF.rosa));
    },
    ciruelo_noche(p) {
      p.fondo(HF.negro);
      p.disco(70, 36, 20, HF.oro); p.disco(78, 31, 18, HF.negro);
      rama(p, "M-4 128 C24 116 30 92 52 88 C76 84 82 66 104 62", 7, HF.vino); rama(p, "M34 100 C30 80 18 72 16 54 M66 84 C64 68 54 62 52 48 M80 76 C86 92 94 100 96 116", 3.4, HF.vino);
      [[16, 54, 11], [22, 78, 9], [52, 48, 10], [60, 70, 9], [92, 62, 10], [96, 114, 9], [46, 96, 9], [12, 118, 10]].forEach(([x, y, r], i) => p.flor(x, y, r, i % 3 === 1 ? HF.rosa : HF.rojo, HF.crema, i * 31));
    },
    cerezo_rama(p) {
      p.fondo(HF.papel);
      p.forma("M0 0 H100 V18 C66 32 30 4 0 20 Z", HF.negro);
      rama(p, "M104 34 C78 42 66 66 44 74 C26 80 14 98 -4 104", 6); rama(p, "M70 58 C76 78 88 84 90 104 M40 76 C40 94 52 104 50 122", 3);
      [[86, 42, 13], [66, 60, 12], [42, 74, 13], [18, 92, 13], [90, 104, 12], [80, 80, 10], [50, 122, 12], [46, 100, 10], [28, 60, 9]].forEach(([x, y, r], i) => p.flor(x, y, r, i % 2 ? HF.rosa : HF.rojo, HF.crema, i * 21));
      [[62, 44], [28, 108], [70, 118], [12, 70]].forEach(([x, y], i) => p.elipse(x, y, 3, 5, HF.rosa, i * 40));
    },
    cerezo_lluvia(p) {
      p.fondo(HF.morado);
      suelo(p, 116, HF.negro);
      rama(p, "M22 146 C28 110 18 80 34 54 C40 44 36 30 40 18", 8); rama(p, "M32 60 C48 50 58 54 74 42 M26 86 C16 74 10 74 2 64", 4);
      [[18, 16, 15], [42, 10, 16], [68, 18, 15], [90, 12, 13], [30, 34, 13], [56, 36, 14], [80, 40, 13], [6, 36, 12], [6, 60, 11]].forEach(([x, y, r], i) => p.flor(x, y, r, i % 3 ? HF.rosa : HF.crema, HF.rojo, i * 17));
      [[50, 62], [66, 72], [86, 66], [58, 90], [78, 94], [92, 86], [48, 108], [70, 114], [88, 120], [60, 130], [38, 124]].forEach(([x, y], i) => p.elipse(x, y, 2.6, 4.4, i % 2 ? HF.rosa : HF.crema, 30 + i * 37));
    },
    glicinia_blanca(p) {
      p.fondo(HF.verde);
      rama(p, "M-4 18 C28 4 70 26 104 10", 6);
      [[12, 22, 12], [32, 20, 9], [52, 24, 14], [72, 20, 10], [90, 18, 13]].forEach(([x, y, n], k) => racimo(p, x, y, n, HF.crema, k % 2 ? HF.lila : HF.rosa));
      [[22, 14, 40], [62, 16, -40], [82, 12, 30]].forEach(([x, y, g]) => p.elipse(x, y, 5, 11, HF.negro, g));
    },
    iris(p) {
      p.fondo(HF.papel);
      cielo(p, HF.oro);
      hojasIris(p, [[14, 146, 92], [34, 146, 72], [54, 146, 96], [76, 146, 74], [90, 146, 96]]);
      p.iris(54, 44, 17); p.iris(18, 62, 14); p.iris(86, 58, 14); p.iris(36, 88, 11); p.iris(74, 90, 11);
    },
    iris_agua(p) {
      p.fondo(HF.azul);
      p.disco(76, 28, 15, HF.crema);
      [96, 110, 124, 138].forEach((y) => olas(p, y, HF.crema));
      hojasIris(p, [[18, 112, 64], [38, 118, 72], [60, 114, 60]]);
      p.iris(18, 46, 14); p.iris(40, 40, 15); p.iris(62, 56, 13);
    },
    peonia(p) {
      p.fondo(HF.papel);
      cielo2(p, HF.negro);
      hojasPeonia(p, [[14, 112, 50], [86, 112, -50], [30, 132, 20], [70, 132, -20], [18, 62, 60], [84, 58, -60]]);
      hojasPeonia(p, [[50, 134, 0], [8, 88, 30], [92, 86, -30]], HF.verde);
      peonia(p, 50, 80, 34, HF.rojo, HF.rosa);
      p.disco(20, 44, 7, HF.rojo); p.disco(80, 40, 7, HF.rosa);
    },
    peonia_blanca(p) {
      p.fondo(HF.vino);
      hojasPeonia(p, [[16, 50, 40], [50, 58, 10], [86, 98, -40], [14, 116, 60], [60, 132, -70], [88, 40, -30]], HF.verde);
      peonia(p, 32, 40, 24, HF.crema, HF.rosa); peonia(p, 68, 86, 27, HF.crema, HF.rosa); peonia(p, 22, 114, 17, HF.rosa, HF.crema);
    },
    trebol(p) {
      p.fondo(HF.papel);
      p.forma("M0 0 H100 V22 C64 38 36 8 0 26 Z", HF.morado);
      trebol(p, 14, 146, 102, 10, HF.rojo, HF.negro); trebol(p, 38, 146, 116, -2, HF.rosa, HF.negro); trebol(p, 64, 146, 108, 4, HF.rojo, HF.negro); trebol(p, 90, 146, 98, -8, HF.rosa, HF.negro);
    },
    trebol_noche(p) {
      p.fondo(HF.negro);
      p.disco(32, 40, 22, HF.crema);
      p.forma("M0 118 C30 104 66 124 100 108 V142 H0 Z", HF.vino);
      trebol(p, 20, 140, 74, 14, HF.rosa, HF.salvia); trebol(p, 52, 144, 104, 8, HF.rojo, HF.verde); trebol(p, 84, 142, 112, -10, HF.rosa, HF.salvia);
      [[70, 24], [88, 14], [60, 10]].forEach(([x, y]) => destello(p, x, y, 5, HF.oro));
    },
    susuki_viento(p) {
      p.fondo(HF.oro);
      p.forma("M0 0 H100 V26 C64 44 30 14 0 30 Z", HF.rojo);
      p.trazo("M6 50 q20 -10 40 0 t46 -4 M14 62 q16 -8 32 0 t36 -3", HF.crema, 1.6);
      p.forma("M0 104 C30 84 64 92 100 110 V142 H0 Z", HF.negro);
      pasto(p, [[6, 108, 40, 24], [20, 100, 46, 28], [36, 96, 44, 22], [52, 96, 46, 30], [68, 100, 40, 24], [82, 106, 34, 28]], HF.negro);
      pasto(p, [[14, 138, 30, 24], [44, 136, 32, 28], [70, 138, 28, 22]], HF.crema);
    },
    crisantemo(p) {
      p.fondo(HF.papel);
      cielo(p, HF.rojo);
      rama(p, "M50 146 C48 120 54 100 50 72 M50 120 C36 114 28 110 22 104 M50 112 C64 108 72 104 80 98", 2.6, HF.verde);
      [[30, 128, 60], [72, 126, -60], [40, 98, 50], [62, 92, -50], [12, 126, 30], [90, 122, -30]].forEach(([x, y, g]) => p.elipse(x, y, 7, 15, HF.verde, g));
      p.crisantemo(50, 60, 27, HF.oro, HF.vino); p.crisantemo(20, 98, 16, HF.oro, HF.rojo); p.crisantemo(82, 94, 17, HF.oro, HF.rojo);
    },
    crisantemo_rojo(p) {
      p.fondo(HF.oro);
      p.trazo("M-4 30 C20 20 30 44 54 34 C74 26 84 42 104 32 M-4 40 C20 30 30 54 54 44 C74 36 84 52 104 42", HF.crema, 3);
      [[20, 74, 40], [82, 70, -40], [50, 116, 0], [12, 128, 40], [88, 130, -40]].forEach(([x, y, g]) => p.elipse(x, y, 8, 20, HF.negro, g));
      p.crisantemo(32, 58, 21, HF.rojo, HF.crema); p.crisantemo(74, 84, 22, HF.vino, HF.oro); p.crisantemo(30, 112, 20, HF.rojo, HF.crema);
    },
    arce_hojas(p) {
      p.fondo(HF.papel);
      p.forma("M0 0 H100 V20 C70 6 34 34 0 18 Z", HF.negro);
      rama(p, "M-4 40 C24 44 40 66 62 70 C80 74 92 92 104 98", 4.6); rama(p, "M30 52 C28 74 36 88 32 108 M66 72 C72 56 84 52 90 38", 2.8);
      [[14, 46, 19, 160, HF.rojo], [46, 48, 18, 20, HF.oro], [88, 38, 19, 40, HF.vino], [32, 106, 24, 180, HF.rojo], [66, 90, 20, 170, HF.oro], [86, 116, 21, 150, HF.rojo], [58, 126, 15, 210, HF.vino], [10, 84, 15, 230, HF.oro]].forEach((a) => p.hojaArce(a[0], a[1], a[2], a[4], a[3]));
    },
    arce_rio(p) {
      p.fondo(HF.azul);
      p.trazo("M-4 20 C30 6 44 40 104 20 M-4 48 C24 32 52 68 104 46 M-4 78 C34 62 50 98 104 74 M-4 108 C28 92 56 128 104 104 M-4 132 C30 120 60 150 104 130", HF.crema, 2.2);
      p.trazo("M-4 34 C30 20 44 54 104 34 M-4 92 C34 76 50 112 104 90", HF.gris, 1.4);
      [[22, 28, 19, 30, HF.rojo], [72, 34, 17, 120, HF.oro], [40, 66, 20, -40, HF.rojo], [84, 78, 19, 70, HF.vino], [18, 100, 17, 200, HF.oro], [58, 112, 20, 10, HF.rojo], [90, 124, 14, 160, HF.oro]].forEach((a) => p.hojaArce(a[0], a[1], a[2], a[4], a[3]));
    },
    relampago(p) {
      p.fondo(HF.rojo);
      p.forma("M0 0 H100 V44 C86 58 70 38 54 50 C38 60 22 40 0 54 Z", HF.negro);
      p.trazo("M10 30 a10 10 0 1 1 10 10 M40 24 a9 9 0 1 1 9 9 M70 28 a10 10 0 1 1 10 10", HF.gris, 2);
      p.sauce(10, 84); p.sauce(92, 92); p.sauce(24, 60);
      p.forma("M62 34 L34 82 L50 82 L36 126 L76 68 L58 68 L74 34 Z", HF.oro); p.trazo("M62 34 L34 82 L50 82 L36 126 L76 68 L58 68 L74 34 Z", HF.negro, 2);
      p.forma("M0 128 C24 118 60 138 100 122 V142 H0 Z", HF.negro);
      p.trazo("M84 60 l-8 24 M18 96 l-6 18 M84 104 l-6 16 M62 112 l-4 12", HF.crema, 1.6);
    },
    paulonia_nieve(p) {
      p.fondo(HF.azul);
      copos(p, [[10, 12], [28, 26, 1.4], [46, 8], [66, 22, 1.4], [88, 12], [94, 40, 1.4], [6, 46], [38, 42, 1.4], [78, 48]]);
      p.floresPaulonia(50, 82); p.floresPaulonia(22, 90); p.floresPaulonia(78, 90);
      p.hojaPaulonia(24, 112, 26, HF.negro, -10); p.hojaPaulonia(76, 112, 26, HF.negro, 10); p.hojaPaulonia(50, 126, 24, HF.vino);
      p.trazo("M6 100 q8 -8 16 -4 M62 96 q10 -6 18 0 M40 110 q10 -7 20 0", HF.crema, 4);
      p.forma("M0 136 C30 128 66 140 100 132 V142 H0 Z", HF.crema);
    },
    paulonia_oro(p) {
      p.fondo(HF.vino);
      p.disco(50, 58, 40, HF.oro);
      p.floresPaulonia(50, 70); p.floresPaulonia(28, 78); p.floresPaulonia(72, 78);
      p.hojaPaulonia(26, 102, 27, HF.negro, -12); p.hojaPaulonia(74, 102, 27, HF.negro, 12); p.hojaPaulonia(50, 118, 26, HF.rojo);
    },

    /* ================= Serie de los espíritus ================= */
    fuji(p) {
      p.fondo(HF.rojo);
      p.disco(68, 38, 25, HF.oro);
      p.forma("M-10 112 C16 98 32 60 42 42 L58 42 C68 60 84 98 110 112 Z", HF.azul);
      p.forma("M42 42 L58 42 C64 54 70 64 75 73 L67 68 L62 80 L54 69 L48 84 L42 69 L34 79 L31 66 L25 72 C32 62 38 50 42 42 Z", HF.crema);
      p.forma("M0 98 C14 90 26 102 40 96 C54 90 66 102 80 96 C90 92 96 96 100 98 V118 H0 Z", HF.crema);
      p.forma("M0 110 H100 V142 H0 Z", HF.negro);
      p.pinos(12, 126, 18); p.pinos(90, 128, 20); p.pinos(46, 140, 18); p.pinos(70, 142, 14);
      p.ganso(26, 26, 0.6); p.ganso(40, 16, 0.5);
      p.trazo("M0 62 h20 M10 68 h18 M78 78 h22", HF.oro, 2);
    },
    dragon_nubes(p) {
      p.fondo(HF.morado);
      p.disco(50, 50, 44, HF.oro);
      const cuerpo = "M22 126 C-4 104 30 88 56 96 C88 106 98 78 72 70 C48 62 30 72 28 52 C27 42 34 34 44 34";
      p.trazo(cuerpo, HF.negro, 19); p.trazo(cuerpo, HF.verde, 15.5); p.trazo(cuerpo, HF.salvia, 6, { "stroke-dasharray": "2 5" });
      p.forma("M36 24 C44 14 62 16 72 26 L86 32 C88 36 86 40 80 40 L66 42 C58 50 42 48 38 40 Z", HF.verde);
      p.forma("M66 41 L84 41 C82 47 72 49 62 45 Z", HF.rojo); p.trazo("M69 41 v3.5 M74 41 v3.5 M79 41 v3", HF.crema, 1.8);
      p.disco(61, 29, 4.2, HF.crema); p.disco(62.4, 29.4, 2, HF.negro); p.disco(83, 34, 1.4, HF.negro);
      p.trazo("M46 20 C44 8 34 8 28 4 M54 18 C54 8 48 4 44 -2 M36 10 l-8 2", HF.crema, 2.6);
      p.trazo("M82 36 C94 32 92 20 98 16 M80 43 C90 50 94 44 98 50", HF.rojo, 1.7);
      p.forma("M36 24 C26 24 20 32 14 30 C20 38 14 42 10 46 C20 48 26 46 32 42 Z", HF.rojo);
      p.trazo("M40 98 l-6 14 M40 98 l3 15 M40 98 l10 12 M82 84 l12 6 M82 84 l6 13", HF.oro, 2.6);
      [[4, 122], [30, 134], [62, 128], [88, 120], [98, 136], [12, 140], [76, 140]].forEach(([x, y]) => p.disco(x, y, 14, HF.crema));
      p.trazo("M4 122 a7 7 0 1 1 7 7 M58 130 a8 8 0 1 1 8 8 M84 124 a7 7 0 1 1 7 7 M28 138 a7 7 0 1 1 7 7", HF.lila, 1.8);
    },
    zorro9(p) {
      p.fondo(HF.negro);
      p.disco(50, 44, 34, HF.rojo);
      [-72, -54, -36, -18, 0, 18, 36, 54, 72].forEach((g, i) => {
        const c = p.add("g", { transform: "translate(50 106) rotate(" + g + ")" });
        p.add("path", { d: "M-3 0 C-14 -34 -8 -60 2 -78 C10 -58 12 -32 3 0 Z", fill: i % 2 ? HF.crema : HF.oro }, c);
        p.add("path", { d: "M-6 -56 C-5 -66 -2 -72 2 -78 C6 -70 8 -62 9 -54 Q2 -62 -6 -56 Z", fill: HF.rojo }, c);
      });
      p.forma("M30 134 C28 110 38 96 50 96 C62 96 72 110 70 134 Z", HF.crema);
      p.forma("M42 104 L50 128 L58 104 Z", HF.oro);
      p.trazo("M32 74 L30 54 L43 64 L57 64 L70 54 L68 74 C68 86 58 94 50 100 C42 94 32 86 32 74 Z", HF.negro, 6);
      p.forma("M32 74 L30 54 L43 64 L57 64 L70 54 L68 74 C68 86 58 94 50 100 C42 94 32 86 32 74 Z", HF.crema);
      p.forma("M34 60 L34 70 L40 65 Z", HF.rojo); p.forma("M66 60 L66 70 L60 65 Z", HF.rojo);
      p.trazo("M37 78 q5 -5 9 0 M54 78 q4 -5 9 0", HF.rojo, 2.4); p.elipse(50, 95, 3, 2.2, HF.negro); p.disco(50, 70, 2.6, HF.rojo);
      p.trazo("M36 86 l6 1 M64 86 l-6 1", HF.rojo, 1.6);
      p.forma("M0 134 C30 126 70 126 100 134 V142 H0 Z", HF.vino);
    },
    tanuki(p) {
      p.fondo(HF.verde);
      p.disco(76, 28, 17, HF.oro);
      suelo(p, 126, HF.negro);
      p.elipse(80, 112, 9, 21, HF.vino, 42); p.elipse(88, 100, 6.5, 8, HF.negro, 42);
      p.elipse(48, 102, 29, 32, HF.vino); p.elipse(48, 108, 21, 24, HF.papel);
      p.trazo("M44 108 a4 4 0 1 1 5 4", HF.vino, 1.8);
      p.disco(26, 44, 7, HF.negro); p.disco(70, 44, 7, HF.negro);
      p.elipse(48, 60, 25, 21, HF.vino); p.elipse(48, 67, 13, 10, HF.papel);
      p.elipse(37, 58, 8.5, 6.5, HF.negro, 18); p.elipse(59, 58, 8.5, 6.5, HF.negro, -18);
      p.disco(38, 57.5, 3.4, HF.crema); p.disco(58, 57.5, 3.4, HF.crema); p.disco(38.6, 58, 1.8, HF.negro); p.disco(57.4, 58, 1.8, HF.negro);
      p.elipse(48, 63.5, 3.8, 2.8, HF.negro); p.trazo("M42 69 q6 5 12 0", HF.negro, 1.6);
      p.hojaArce(50, 40, 12, HF.rojo, 0);
      p.elipse(18, 100, 7, 11, HF.crema); p.forma("M14.5 87 h7 v5 h-7 Z", HF.crema); p.trazo("M13 100 h10", HF.rojo, 3); p.elipse(27, 98, 8, 5, HF.negro, -20);
      p.elipse(36, 132, 10, 5, HF.negro); p.elipse(62, 132, 10, 5, HF.negro);
    },
    koi(p) {
      p.fondo(HF.azul);
      [18, 40, 62, 84, 106, 128].forEach((y, i) => p.trazo("M-6 " + y + " C24 " + (y - 16) + " 44 " + (y + 14) + " 106 " + (y - 6), i % 2 ? HF.crema : HF.gris, 2));
      p.forma("M30 120 C12 118 8 132 4 138 C20 138 30 134 38 126 C38 134 42 140 50 142 C50 130 46 122 38 116 Z", HF.rojo);
      p.forma("M30 122 C20 92 34 60 60 34 C70 24 84 20 90 26 C94 36 86 48 80 58 C68 86 54 110 38 124 Z", HF.crema);
      p.forma("M60 34 C70 24 84 20 90 26 C92 34 88 42 84 50 C74 52 64 44 60 34 Z", HF.rojo); p.forma("M40 72 C52 70 62 78 62 90 C54 96 42 92 35 84 C36 80 38 76 40 72 Z", HF.rojo); p.forma("M32 108 C38 104 46 106 48 112 L38 123 L31 121 Z", HF.negro);
      p.forma("M44 64 C30 60 22 66 16 74 C28 78 36 76 41 74 Z", HF.rosa); p.forma("M74 70 C86 74 90 84 90 94 C80 90 72 84 69 80 Z", HF.rosa);
      p.disco(80, 34, 3, HF.crema); p.disco(80.6, 33.6, 1.6, HF.negro); p.trazo("M90 27 C96 26 97 20 96 16 M91 31 C98 34 99 28 100 26", HF.oro, 1.6);
      p.trazo("M56 56 q5 3 8 8 M50 64 q5 3 9 8", HF.gris, 1.2);
      [[12, 28], [24, 18], [90, 116], [78, 126], [94, 100]].forEach(([x, y]) => p.disco(x, y, 3.4, HF.crema));
    },
    oni(p) {
      p.fondo(HF.oro);
      rayos(p, 50, 72, 104, 14, HF.papel);
      p.forma("M26 44 C18 32 18 18 24 8 C28 22 36 32 42 38 Z", HF.crema); p.forma("M74 44 C82 32 82 18 76 8 C72 22 64 32 58 38 Z", HF.crema);
      p.trazo("M22 26 l7 -2 M25 34 l8 -4 M78 26 l-7 -2 M75 34 l-8 -4", HF.oro, 1.8);
      p.forma("M18 66 C16 44 32 34 50 34 C68 34 84 44 82 66 C82 78 88 86 82 98 C76 114 62 124 50 124 C38 124 24 114 18 98 C12 86 18 78 18 66 Z", HF.rojo);
      p.forma("M28 40 C36 30 44 40 50 32 C56 40 64 30 72 40 C62 46 38 46 28 40 Z", HF.negro);
      p.trazo("M26 58 C34 52 42 58 46 66 M74 58 C66 52 58 58 54 66", HF.negro, 5);
      p.elipse(36, 72, 8, 6, HF.oro, 14); p.elipse(64, 72, 8, 6, HF.oro, -14); p.disco(37, 72, 2.8, HF.negro); p.disco(63, 72, 2.8, HF.negro);
      p.forma("M42 86 C42 78 58 78 58 86 C62 92 38 92 42 86 Z", HF.vino);
      p.forma("M28 98 C40 92 60 92 72 98 C68 112 32 112 28 98 Z", HF.negro);
      p.forma("M33 98 L37 86 L41 97 Z M67 98 L63 86 L59 97 Z", HF.crema); p.trazo("M42 98 h16 M42 106 h16", HF.crema, 3, { "stroke-dasharray": "3 1.6", "stroke-linecap": "butt" });
      p.trazo("M22 84 q6 2 8 8 M78 84 q-6 2 -8 8", HF.vino, 2);
    },
    torii(p) {
      p.fondo(HF.lila);
      p.disco(50, 66, 28, HF.crema);
      p.forma("M0 28 C20 18 34 30 50 26 C66 22 82 32 100 24 V10 H0 Z", HF.papel); p.forma("M0 0 H100 V14 C70 24 40 6 0 18 Z", HF.morado);
      p.forma("M0 94 C20 84 34 92 50 90 C70 88 84 96 100 88 V106 H0 Z", HF.morado);
      p.forma("M0 100 H100 V142 H0 Z", HF.azul);
      p.forma("M26 46 h9 l-3 74 h-10 Z", HF.rojo); p.forma("M65 46 h9 l4 74 h-10 Z", HF.rojo); p.forma("M18 60 H82 V67 H18 Z", HF.rojo); p.forma("M46 48 H54 V61 H46 Z", HF.oro);
      p.forma("M6 34 C30 42 70 42 94 34 L92 47 C70 51 30 51 8 47 Z", HF.rojo); p.forma("M4 30 C30 39 70 39 96 30 L95 36 C70 44 30 44 5 36 Z", HF.negro);
      p.forma("M21 114 h12 v8 h-12 Z M67 114 h12 v8 h-12 Z", HF.negro);
      p.trazo("M8 112 h10 M40 108 h20 M36 118 h28 M84 116 h12 M10 128 h30 M52 130 h34 M28 137 h20", HF.crema, 1.7);
      p.trazo("M22 126 h12 M68 126 h12", HF.rojo, 2.4);
    },
    daruma(p) {
      p.fondo(HF.papel);
      p.trazo("M0 20 H100 M0 124 H100", HF.oro, 3); p.forma("M0 124 H100 V142 H0 Z", HF.negro);
      p.forma("M50 24 C80 24 92 52 90 82 C88 108 74 124 50 124 C26 124 12 108 10 82 C8 52 20 24 50 24 Z", HF.rojo);
      p.forma("M50 40 C70 40 78 52 76 66 C74 82 64 88 50 88 C36 88 26 82 24 66 C22 52 30 40 50 40 Z", HF.papel);
      p.trazo("M30 53 C36 46 42 48 46 54 M70 53 C64 46 58 48 54 54", HF.negro, 4.6);
      p.disco(38, 65, 7.5, HF.crema); p.disco(62, 65, 7.5, HF.crema); p.trazo("M30.5 65 a7.5 7.5 0 1 0 15 0 a7.5 7.5 0 1 0 -15 0 M54.5 65 a7.5 7.5 0 1 0 15 0 a7.5 7.5 0 1 0 -15 0", HF.negro, 1.4); p.disco(38, 65, 3.8, HF.negro);
      p.forma("M47 70 h6 l2 5 h-10 Z", HF.rosa); p.trazo("M44 81 q6 -3 12 0", HF.rojo, 2.4); p.trazo("M30 78 q-1 5 4 8 M70 78 q1 5 -4 8", HF.negro, 2.4);
      p.trazo("M20 92 q12 6 16 22 M80 92 q-12 6 -16 22 M38 94 v26 M62 94 v26", HF.oro, 2.6); p.flor(50, 106, 12, HF.oro, HF.rojo, 0);
    },
    gato(p) {
      p.fondo(HF.rojo);
      rayos(p, 50, 70, 104, 12, HF.vino);
      p.elipse(50, 106, 30, 32, HF.crema);
      p.forma("M72 90 C82 78 84 56 80 36 C78 28 66 30 67 40 C68 56 64 68 58 78 Z", HF.crema); p.trazo("M69 38 v6 M74 36 v7 M79 38 v6", HF.rosa, 1.8);
      p.forma("M22 60 L20 32 L38 46 Z", HF.crema); p.forma("M66 60 L70 38 L54 46 Z", HF.crema); p.forma("M25 50 L24 38 L33 46 Z", HF.rojo); p.forma("M64 50 L66.5 42 L58.5 46 Z", HF.rojo);
      p.elipse(44, 64, 25, 21, HF.crema); p.elipse(30, 49, 8, 6, HF.oro, -30);
      p.trazo("M30 62 q4 -5 8 0 M50 62 q4 -5 8 0", HF.negro, 2.4); p.elipse(44, 69, 2.6, 2, HF.rojo); p.trazo("M44 71 q-3 5 -7 3 M44 71 q3 5 7 3 M24 68 h-10 M25 73 l-9 3 M64 68 h8", HF.negro, 1.4);
      p.trazo("M26 84 C36 92 54 92 64 84", HF.rojo, 5); p.disco(45, 92, 5, HF.oro); p.trazo("M45 92 v4", HF.negro, 1.4);
      p.elipse(42, 114, 15, 18, HF.oro); p.elipse(42, 114, 11.5, 14.5, HF.crema); p.trazo("M42 104 v20 M36 110 h12 M36 118 h12", HF.vino, 2.4);
      p.elipse(30, 136, 10, 5, HF.crema); p.elipse(66, 136, 10, 5, HF.crema);
    },
    farol(p) {
      p.fondo(HF.negro);
      p.disco(50, 72, 48, HF.vino); p.trazo("M-4 12 C30 24 70 24 104 12", HF.oro, 1.8);
      p.trazo("M50 18 v14", HF.oro, 2);
      p.forma("M36 32 H64 V39 H36 Z", HF.oro);
      p.forma("M38 39 H62 C80 48 84 92 62 104 H38 C16 92 20 48 38 39 Z", HF.rojo);
      p.trazo("M27 50 H73 M23 61 H77 M22 72 H78 M23 83 H77 M28 94 H72", HF.vino, 1.6);
      p.flor(50, 72, 19, HF.crema, HF.oro, 0);
      p.forma("M36 104 H64 V111 H36 Z", HF.oro); p.trazo("M50 111 v8 M44 119 v14 M48 119 v18 M52 119 v18 M56 119 v14", HF.oro, 1.8);
      [[10, 34, 7], [90, 34, 7]].forEach(([x, y, r]) => { p.trazo("M" + x + " 14 v12", HF.oro, 1.2); p.elipse(x, y + 2, r, r * 1.3, HF.oro); });
      [[14, 120], [86, 122], [16, 60], [88, 66]].forEach(([x, y]) => destello(p, x, y, 5, HF.oro));
    },
    paraguas(p) {
      p.fondo(HF.lila);
      p.trazo("M12 6 l-6 18 M34 2 l-6 18 M82 4 l-6 18 M96 30 l-6 18 M8 58 l-5 16 M92 86 l-5 16 M14 100 l-5 16", HF.crema, 1.8);
      p.forma("M50 12 C72 30 86 64 88 88 C80 82 72 82 66 90 C60 82 40 82 34 90 C28 82 20 82 12 88 C14 64 28 30 50 12 Z", HF.rojo);
      p.trazo("M50 12 C42 40 36 66 34 89 M50 12 C58 40 64 66 66 89", HF.vino, 1.8); p.trazo("M50 12 V4", HF.negro, 4);
      p.disco(50, 54, 12, HF.crema); p.disco(51, 55, 6, HF.negro); p.disco(53, 53, 2, HF.crema);
      p.forma("M38 72 C46 78 56 78 64 72 C62 82 40 82 38 72 Z", HF.negro); p.forma("M46 76 C44 88 46 98 52 98 C58 98 57 86 56 76 Z", HF.rosa);
      p.trazo("M50 100 V122", HF.oro, 6); p.trazo("M40 122 H60", HF.negro, 4); p.trazo("M44 124 v8 M56 124 v8", HF.negro, 4);
      p.trazo("M22 134 q28 -8 56 0", HF.crema, 1.8);
      p.trazo("M16 82 C8 84 6 92 10 98 M84 82 C92 84 94 76 98 74", HF.oro, 3);
    },
    teru(p) {
      p.fondo(HF.azul);
      p.trazo("M12 4 l-4 14 M30 10 l-4 14 M74 6 l-4 14 M92 18 l-4 14 M16 50 l-4 14 M88 60 l-4 14 M12 96 l-4 14 M90 104 l-4 14", HF.lila, 1.8);
      p.trazo("M50 -2 V30", HF.crema, 1.8);
      p.forma("M50 62 C40 74 24 96 18 122 C26 116 32 118 36 124 C42 116 46 118 50 126 C54 118 60 116 64 124 C68 118 76 116 82 122 C76 96 60 74 50 62 Z", HF.crema);
      p.trazo("M44 78 C38 92 36 104 36 114 M56 78 C62 92 64 104 64 114", HF.gris, 1.2);
      p.disco(50, 48, 21, HF.crema); p.trazo("M38 66 C46 71 54 71 62 66", HF.rojo, 5); p.trazo("M50 69 l-8 11 M50 69 l8 11", HF.rojo, 2.8);
      p.disco(42, 46, 2.6, HF.negro); p.disco(58, 46, 2.6, HF.negro); p.trazo("M44 54 q6 6 12 0", HF.negro, 2); p.elipse(36, 53, 4, 2.4, HF.rosa); p.elipse(64, 53, 4, 2.4, HF.rosa);
      p.forma("M0 136 C30 128 70 142 100 132 V142 H0 Z", HF.negro);
    },

    /* ================= Serie de la noche de casino ================= */
    siete(p) {
      p.fondo(HF.vino);
      rayos(p, 50, 70, 110, 16, HF.rojo);
      p.disco(50, 70, 42, HF.oro); p.disco(50, 70, 37, HF.negro);
      p.forma("M28 42 H74 V54 C62 68 56 82 54 100 H38 C40 82 48 68 57 56 H38 V62 H28 Z", HF.oro);
      p.forma("M32 46 H70 V53 C59 66 53 80 51 96 H42.5 C45 80 52 65 62 52 H34 V58 H32 Z", HF.rojo);
      [[14, 22, 9], [86, 20, 11], [12, 118, 11], [88, 120, 9], [50, 14, 6], [50, 130, 6]].forEach(([x, y, r]) => destello(p, x, y, r, HF.crema));
    },
    ruleta(p) {
      p.fondo(HF.verde);
      p.trazo("M4 4 H96 V138 H4 Z", HF.oro, 1.6);
      p.disco(50, 70, 43, HF.oro); p.disco(50, 70, 39, HF.vino);
      for (let i = 0; i < 16; i++) {
        const a = (i * Math.PI) / 8, b = a + Math.PI / 8, q = (r, t) => (50 + Math.cos(t) * r).toFixed(1) + " " + (70 + Math.sin(t) * r).toFixed(1);
        p.forma("M" + q(37, a) + " A37 37 0 0 1 " + q(37, b) + " L" + q(22, b) + " A22 22 0 0 0 " + q(22, a) + " Z", i === 0 ? HF.salvia : i % 2 ? HF.rojo : HF.negro);
      }
      p.disco(50, 70, 22, HF.oro); p.disco(50, 70, 18, HF.vino);
      p.trazo("M50 54 V86 M34 70 H66 M39 59 L61 81 M61 59 L39 81", HF.oro, 3); p.disco(50, 70, 6, HF.crema);
      p.disco(68, 46, 4, HF.crema);
      [[14, 16], [86, 16], [14, 126], [86, 126]].forEach(([x, y]) => p.flor(x, y, 8, HF.oro, HF.vino, 0));
    },
    cohete(p) {
      p.fondo(HF.negro);
      p.disco(78, 26, 18, HF.crema); p.disco(72, 22, 3.6, HF.gris); p.disco(84, 32, 2.6, HF.gris); p.disco(80, 18, 2, HF.gris);
      [[12, 14], [34, 8, 1.2], [14, 46, 1.2], [92, 66], [88, 92, 1.2], [50, 20, 1.2], [8, 78]].forEach(([x, y, r]) => p.disco(x, y, r || 1.7, HF.oro));
      const g = p.add("g", { transform: "translate(46 74) rotate(28)" }), f = (d, c) => p.add("path", { d, fill: c }, g);
      f("M-9 30 C-14 46 -4 50 0 68 C4 50 14 46 9 30 Z", HF.rojo); f("M-5 30 C-7 40 -2 44 0 54 C2 44 7 40 5 30 Z", HF.oro);
      f("M-12 8 L-24 30 L-10 26 Z", HF.vino); f("M12 8 L24 30 L10 26 Z", HF.vino);
      f("M0 -44 C14 -30 16 0 11 30 H-11 C-16 0 -14 -30 0 -44 Z", HF.crema); f("M0 -44 C7 -37 11 -28 12.6 -18 H-12.6 C-11 -28 -7 -37 0 -44 Z", HF.rojo); f("M-12.6 18 H12.6 L11 30 H-11 Z", HF.rojo);
      p.add("circle", { cx: 0, cy: -2, r: 7.5, fill: HF.oro }, g); p.add("circle", { cx: 0, cy: -2, r: 5, fill: HF.azul }, g);
      [[6, 136, 15], [28, 142, 14], [50, 138, 12], [70, 144, 14], [94, 140, 14]].forEach(([x, y, r]) => p.disco(x, y, r, HF.lila));
    },
    caballo(p) {
      p.fondo(HF.salvia);
      p.forma("M0 0 H100 V22 C66 36 34 8 0 24 Z", HF.rojo);
      p.forma("M0 116 H100 V142 H0 Z", HF.vino); p.trazo("M0 108 H100 M12 100 V118 M50 100 V118 M88 100 V118", HF.crema, 2.6);
      p.forma("M16 142 C20 112 26 92 40 76 C34 74 26 80 20 82 C12 82 8 74 14 68 C22 58 32 48 42 42 L42 28 L52 38 C74 42 88 70 86 108 C86 122 88 132 92 142 Z", HF.negro);
      p.forma("M52 38 C74 42 90 70 88 108 C82 100 80 92 74 90 C76 82 70 76 64 76 C66 66 58 62 54 60 C56 52 52 46 46 42 Z", HF.oro);
      p.disco(37, 56, 2.8, HF.crema); p.disco(36.6, 56.4, 1.3, HF.negro); p.disco(15.5, 73, 1.4, HF.crema);
      p.trazo("M20 80 C26 74 30 66 30 58 M30 58 C38 54 42 48 44 42 M30 62 C40 70 46 72 50 74 M48 78 C56 100 60 118 60 140", HF.rojo, 2.6); p.disco(30, 60, 3, HF.oro);
      p.crisantemo(66, 118, 11, HF.rojo, HF.oro);
    },
    corona(p) {
      p.fondo(HF.morado);
      rayos(p, 50, 66, 110, 12, HF.negro);
      p.forma("M16 100 L10 50 L32 70 L50 34 L68 70 L90 50 L84 100 Z", HF.oro); p.forma("M22 95 L18 62 L34 78 L50 48 L66 78 L82 62 L78 95 Z", HF.vino);
      p.forma("M14 98 H86 V112 H14 Z", HF.oro); p.trazo("M16 101 H84 M16 109 H84", HF.crema, 1);
      [[10, 48], [50, 31], [90, 48]].forEach(([x, y]) => { p.disco(x, y, 5.6, HF.crema); p.disco(x, y, 3.2, HF.rojo); });
      [[28, HF.rojo], [50, HF.verde], [72, HF.rojo]].forEach(([x, c]) => p.forma("M" + x + " 100 l5 5 l-5 5 l-5 -5 Z", c));
      p.forma("M50 66 l7 11 l-7 11 l-7 -11 Z", HF.rosa);
      [[18, 22, 7], [82, 20, 7], [20, 128, 6], [80, 128, 6]].forEach(([x, y, r]) => destello(p, x, y, r, HF.crema));
    },
    dados(p) {
      p.fondo(HF.papel);
      cielo2(p, HF.verde);
      p.forma("M0 122 C30 112 70 128 100 116 V142 H0 Z", HF.negro);
      const dado = (x, y, giro, c, puntos, cp) => {
        const g = p.add("g", { transform: "translate(" + x + " " + y + ") rotate(" + giro + ")" });
        p.add("rect", { x: -22, y: -20, width: 44, height: 44, rx: 8, fill: HF.negro }, g); p.add("rect", { x: -22, y: -22, width: 44, height: 44, rx: 8, fill: c }, g);
        puntos.forEach(([a, b]) => p.add("circle", { cx: a, cy: b, r: 4, fill: cp }, g));
      };
      dado(38, 52, -14, HF.rojo, [[-11, -11], [11, -11], [0, 0], [-11, 11], [11, 11]], HF.crema);
      dado(62, 98, 16, HF.crema, [[-11, -11], [-11, 0], [-11, 11], [11, -11], [11, 0], [11, 11]], HF.negro);
      p.trazo("M72 36 q8 4 10 12 M76 28 q12 6 14 18 M20 88 q-2 10 6 16 M12 90 q-2 14 8 22", HF.oro, 2);
    },
    fichas(p) {
      p.fondo(HF.rojo);
      p.forma("M0 116 H100 V142 H0 Z", HF.verde);
      const torre = (x, base, n, c) => {
        for (let i = 0; i < n; i++) {
          const y = base - i * 9;
          p.forma("M" + (x - 18) + " " + y + " v7 a18 6 0 0 0 36 0 v-7 Z", i % 2 ? HF.crema : c); p.trazo("M" + (x - 10) + " " + (y + 5) + " v6 M" + x + " " + (y + 6.4) + " v6 M" + (x + 10) + " " + (y + 5) + " v6", i % 2 ? c : HF.crema, 4, { "stroke-linecap": "butt" });
          p.elipse(x, y, 18, 6, i % 2 ? HF.crema : c); p.trazo("M" + (x - 18) + " " + y + " a18 6 0 0 0 36 0", HF.negro, 0.9);
        }
        p.elipse(x, base - (n - 1) * 9, 11, 3.6, HF.oro);
      };
      torre(74, 112, 9, HF.morado); torre(28, 116, 6, HF.negro); torre(52, 126, 4, HF.azul);
      destello(p, 28, 34, 10, HF.oro); destello(p, 48, 18, 6, HF.oro); destello(p, 12, 56, 5, HF.oro);
    },
    as(p) {
      p.fondo(HF.papel);
      p.trazo("M7 7 H93 V135 H7 Z", HF.oro, 1.6);
      p.forma("M50 28 C58 46 86 58 86 80 C86 96 68 100 56 88 C56 102 60 108 66 112 H34 C40 108 44 102 44 88 C32 100 14 96 14 80 C14 58 42 46 50 28 Z", HF.negro);
      p.crisantemo(50, 74, 17, HF.oro, HF.rojo);
      [[17, 20, 1], [83, 122, -1]].forEach(([x, y, s]) => {
        const g = p.add("g", { transform: "translate(" + x + " " + y + ") scale(" + s + ")" });
        p.add("path", { d: "M-5 7 L0 -7 L5 7 M-3 3 H3", stroke: HF.negro, "stroke-width": 2, fill: "none", "stroke-linecap": "round", "stroke-linejoin": "round" }, g);
        p.add("path", { d: "M0 11 C1.4 15 6 16 6 20 C6 23 2.4 24 1 21.6 L2 26 H-2 L-1 21.6 C-2.4 24 -6 23 -6 20 C-6 16 -1.4 15 0 11 Z", fill: HF.negro }, g);
      });
    },
    herradura(p) {
      p.fondo(HF.azul);
      p.forma("M0 0 H100 V20 C64 34 36 6 0 24 Z", HF.negro);
      const u = "M26 104 C12 72 20 34 50 34 C80 34 88 72 74 104";
      p.trazo(u, HF.negro, 21); p.trazo(u, HF.oro, 17); p.trazo(u, HF.vino, 2);
      [[24, 92], [21, 74], [25, 56], [38, 42], [62, 42], [75, 56], [79, 74], [76, 92]].forEach(([x, y]) => p.disco(x, y, 2.4, HF.negro));
      p.flor(50, 78, 15, HF.rosa, HF.oro, 0); p.flor(36, 98, 9, HF.rojo, HF.crema, 20); p.flor(64, 98, 9, HF.crema, HF.rojo, 40);
      p.forma("M0 126 C30 116 66 134 100 122 V142 H0 Z", HF.rojo);
    },
    moneda(p) {
      p.fondo(HF.negro);
      p.forma("M0 0 H100 V26 C70 12 36 40 0 24 Z", HF.vino);
      p.trazo("M50 -2 C42 14 58 22 50 42 M50 98 C46 110 54 120 48 144 M50 98 C56 112 60 122 60 144", HF.rojo, 4);
      p.disco(50, 72, 38, HF.oro); p.trazo("M16 72 a34 34 0 1 0 68 0 a34 34 0 1 0 -68 0", HF.vino, 1.8);
      p.forma("M39 61 H61 V83 H39 Z", HF.negro); p.trazo("M39 61 H61 V83 H39 Z", HF.vino, 2.2);
      p.flor(50, 48, 9, HF.vino, HF.oro, 0); p.flor(50, 97, 9, HF.vino, HF.oro, 0); p.trazo("M22 62 q6 4 4 10 q-4 6 2 11 M78 62 q-6 4 -4 10 q4 6 -2 11", HF.vino, 3);
      destello(p, 82, 40, 9, HF.crema); destello(p, 16, 112, 6, HF.crema);
    },
    cerezas(p) {
      p.fondo(HF.papel);
      p.forma("M0 0 H100 V20 C70 34 36 8 0 26 Z", HF.salvia);
      p.trazo("M60 28 C44 44 34 58 32 80 M60 28 C62 50 68 66 70 86", HF.verde, 3.4);
      p.elipse(76, 34, 8, 19, HF.verde, 66); p.trazo("M62 29 L92 40", HF.salvia, 1.4); p.elipse(44, 28, 6, 13, HF.verde, -64);
      p.disco(32, 98, 21, HF.rojo); p.disco(70, 104, 21, HF.vino);
      p.trazo("M20 92 a14 14 0 0 1 9 -9", HF.crema, 3.4); p.trazo("M58 98 a14 14 0 0 1 9 -9", HF.rosa, 3.4);
      p.trazo("M27 80 q5 4 10 0 M65 86 q5 4 10 0", HF.negro, 2);
      p.forma("M0 132 C30 124 66 140 100 128 V142 H0 Z", HF.oro);
    },
    trebol4(p) {
      p.fondo(HF.papel);
      p.disco(50, 62, 42, HF.oro);
      p.trazo("M50 66 C54 90 48 108 62 130", HF.verde, 4.6);
      [0, 90, 180, 270].forEach((a, i) => {
        const g = p.add("g", { transform: "rotate(" + (a + 45) + " 50 62)" });
        p.add("path", { d: "M50 61 C36 50 28 36 38 28 C44 23 49 27 50 32 C51 27 56 23 62 28 C72 36 64 50 50 61 Z", fill: i % 2 ? HF.verde : HF.negro }, g);
        p.add("path", { d: "M50 56 V38", stroke: HF.salvia, "stroke-width": 1.8, "stroke-linecap": "round" }, g);
      });
      p.disco(50, 62, 3, HF.crema);
      p.forma("M0 130 C30 120 62 138 100 126 V142 H0 Z", HF.rojo); [[14, 116], [88, 112]].forEach(([x, y]) => destello(p, x, y, 6, HF.rojo));
    },
  });
})();
