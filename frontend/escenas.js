"use strict";
/*
  El lugar donde está cada mesa. Cada escena es un dibujo de 1200 × 600 que llena el fondo;
  lo importante va arriba y hacia el centro, porque abajo está la mesa y en el teléfono solo se ve la franja central.
  Para un juego nuevo: añade su función aquí con el mismo id. Si no tiene, usa la del blackjack.
*/
const Escenas = (() => {
  const ORO = "#dcb55c", TINTA = "#170d1e";
  let serie = 0, medidor = null;

  function pincel(s) {
    const g = { raiz: s };
    g.p = (d, fill, mas) => s.appendChild(svg("path", Object.assign({ d, fill }, mas)));
    g.linea = (d, stroke, w, mas) => s.appendChild(svg("path", Object.assign({ d, fill: "none", stroke, "stroke-width": w, "stroke-linecap": "round" }, mas)));
    g.r = (x, y, width, height, fill, mas) => s.appendChild(svg("rect", Object.assign({ x, y, width, height, fill }, mas)));
    g.c = (cx, cy, r, fill, mas) => s.appendChild(svg("circle", Object.assign({ cx, cy, r, fill }, mas)));
    g.e = (cx, cy, rx, ry, fill, mas) => s.appendChild(svg("ellipse", Object.assign({ cx, cy, rx, ry, fill }, mas)));
    g.grupo = (atributos, dibujar) => { const n = svg("g", atributos); s.appendChild(n); dibujar(pincel(n)); return n; };
    g.degradado = (colores, tipo) => {                 // colores: [posición, color, ...]; devuelve "url(#id)"
      const id = "esc-" + (++serie), radial = tipo === "radial";
      const n = svg(radial ? "radialGradient" : "linearGradient", radial ? { id } : { id, x1: 0, y1: 0, x2: 0, y2: 1 });
      for (let i = 0; i < colores.length; i += 2) n.appendChild(svg("stop", { offset: colores[i], "stop-color": colores[i + 1] }));
      s.appendChild(n);
      return "url(#" + id + ")";
    };
    return g;
  }

  /* ---------- piezas que se repiten ---------- */
  const azar = (semilla) => { let x = semilla; return () => (x = (x * 16807) % 2147483647) / 2147483647; };

  function estrellas(g, n, alto, semilla) {
    const a = azar(semilla || 7);
    for (let i = 0; i < n; i++) g.c((a() * 1200).toFixed(0), (a() * alto).toFixed(0), (0.7 + a() * 1.5).toFixed(1), "#fff6df", { class: i % 4 ? "" : "es-titila", style: "animation-delay:-" + (a() * 4).toFixed(1) + "s", opacity: (0.45 + a() * 0.5).toFixed(2) });
  }

  function farol(g, x, y, k, color) {                  // cuelga de (x, y)
    g.grupo({ transform: "translate(" + x + " " + y + ") scale(" + k + ")" }, (o) => o.grupo({ class: "es-mece", style: "animation-delay:-" + (x % 30) / 10 + "s" }, (f) => {
      f.c(0, 62, 62, color || "#ffb84d", { opacity: 0.16 });
      f.linea("M0 -60 V32", "#3a2230", 2);
      f.r(-12, 30, 24, 7, TINTA); f.e(0, 62, 27, 29, color || "#ffb84d"); f.e(0, 62, 16, 27, "#fff3c9", { opacity: 0.75 });
      f.linea("M-25 52 Q0 58 25 52 M-27 63 Q0 69 27 63 M-24 74 Q0 80 24 74", "rgba(120,50,20,.45)", 1.4);
      f.r(-12, 88, 24, 7, TINTA); f.linea("M0 95 V112", "#c4203b", 2.5);
    }));
  }

  function nube(g, x, y, k, c, op) {
    g.grupo({ transform: "translate(" + x + " " + y + ") scale(" + k + ")", opacity: op || 1 }, (n) =>
      n.p("M0 0 H170 a11 11 0 0 1 0 22 H112 a11 11 0 0 0 0 22 H214 a11 11 0 0 1 0 22 H40 a11 11 0 0 1 0 -22 H66 a11 11 0 0 0 0 -22 H0 a11 11 0 0 1 0 -22 Z", c));
  }

  function copa(g, x, y, r, colores, semilla) {        // la copa de un cerezo o un arce
    const a = azar(semilla || 3);
    for (let i = 0; i < 26; i++) {
      const t = a() * 6.28, d = Math.sqrt(a()) * r;
      g.c((x + Math.cos(t) * d * 1.45).toFixed(0), (y + Math.sin(t) * d * 0.7).toFixed(0), (r * (0.22 + a() * 0.16)).toFixed(0), colores[i % colores.length]);
    }
  }

  const montes = (g, puntos, c, y) => g.p("M0 " + y + " " + puntos + " V600 H0 Z", c);

  function tejado(g, x, y, w, c) {                     // alero de tejas con las puntas levantadas
    g.p("M" + (x - 18) + " " + (y + 4) + " Q" + (x + 14) + " " + (y - 2) + " " + (x + 30) + " " + (y - 30) + " H" + (x + w - 30) + " Q" + (x + w - 14) + " " + (y - 2) + " " + (x + w + 18) + " " + (y + 4) + " V" + (y + 12) + " H" + (x - 18) + " Z", c, { stroke: ORO, "stroke-width": 2 });
  }

  const ESCENAS = {
    /* Salón de té: una ventana redonda que da al jardín, paneles de papel y faroles */
    blackjack(g) {
      g.r(0, 0, 1200, 600, g.degradado([0, "#4a2733", 0.5, "#341826"]));
      g.grupo({}, (o) => {
        [[60, 250], [890, 250]].forEach(([x, w]) => {
          o.r(x, 20, w, 400, "#f0dcb2"); o.r(x, 20, w, 400, "#ffce7a", { opacity: 0.35 });
          for (let i = 0; i <= 4; i++) o.r(x + (w / 4) * i - 3, 20, 6, 400, "#2a1420");
          for (let j = 0; j <= 8; j++) o.r(x, 20 + j * 48, w, 4, "#2a1420");
          o.linea("M" + x + " 20 h" + w + " v400 h-" + w + " Z", "#2a1420", 13);
        });
      });
      g.r(0, 0, 1200, 18, "#22101a"); g.r(0, 16, 1200, 3, ORO);
      [350, 838].forEach((x) => g.r(x, 0, 14, 600, "#22101a"));
      g.c(600, 118, 142, "#22101a"); g.c(600, 118, 136, ORO); g.c(600, 118, 131, g.degradado([0, "#1b2a5c", 1, "#3f4f8f"]));
      const id = "esc-v" + (++serie), corte = svg("clipPath", { id });
      corte.appendChild(svg("circle", { cx: 600, cy: 118, r: 131 })); g.raiz.appendChild(corte);
      g.grupo({ "clip-path": "url(#" + id + ")" }, (o) => {
        o.c(678, 62, 30, "#fff3cf"); o.c(678, 62, 44, "#fff3cf", { opacity: 0.2 });
        nube(o, 470, 88, 0.6, "#7a86bd", 0.5);
        o.p("M460 190 C520 150 560 186 620 170 C680 154 700 190 740 176 V260 H460 Z", "#1c3148");
        o.linea("M462 60 C500 66 512 92 548 90 M500 76 C512 62 520 56 530 40", "#1c1020", 6);
        copa(o, 492, 62, 46, ["#e2483f", "#c4203b", "#f08a3c"], 5);
      });
      farol(g, 420, 0, 0.85); farol(g, 780, 0, 0.85);
      g.grupo({}, (o) => {                              // ikebana y rollo colgado, para las pantallas anchas
        o.r(12, 40, 34, 220, "#f0dcb2"); o.r(8, 34, 42, 8, ORO); o.r(8, 258, 42, 8, ORO); o.c(29, 110, 11, "#c4203b"); o.linea("M29 140 v70 M20 156 l18 10 M38 178 l-18 10", TINTA, 3.5);
      });
    },

    /* Taberna: cortina noren, barriles de sake y faroles rojos */
    dados(g) {
      g.r(0, 0, 1200, 600, "#4a2617");
      for (let x = 0; x < 1200; x += 60) { g.r(x, 0, 3, 600, "#2b140b"); g.linea("M" + (x + 26) + " 0 V600", "rgba(255,190,120,.07)", 2); }
      g.grupo({}, (o) => {
        o.r(0, 196, 1200, 12, "#2b140b"); o.r(0, 196, 1200, 3, "#a86a3a");
        [60, 166, 272, 840, 946, 1052].forEach((x, i) => {        // barriles envueltos en paja
          o.r(x, 104, 88, 92, i % 2 ? "#efe0bd" : "#e6d2a4", { rx: 12 });
          o.linea("M" + x + " 122 h88 M" + x + " 178 h88", "#a88a4c", 5);
          o.c(x + 44, 150, 21, ["#c4203b", "#2b3f7a", "#1f6e46"][i % 3]); o.c(x + 44, 150, 12, "#efe0bd"); o.c(x + 44, 150, 6, ["#c4203b", "#2b3f7a", "#1f6e46"][i % 3]);
        });
        [[396, 150], [424, 138], [452, 152], [738, 148], [766, 138], [796, 152]].forEach(([x, y], i) => { o.p("M" + x + " 196 V" + y + " q0 -12 6 -16 v-18 h9 v18 q6 4 6 16 V196 Z", ["#3f6b52", "#f0e6d0", "#4a5c8f"][i % 3]); o.r(x, y + 12, 21, 18, "#c4203b"); });
      });
      for (let i = 0; i < 10; i++) {                    // noren: diez paños
        const x = i * 120;
        g.p("M" + (x + 2) + " 0 h116 v" + (74 + (i % 3) * 5) + " q-58 10 -116 0 Z", "#22305e");
        if (i % 2 === 0) { g.c(x + 60, 40, 21, "none", { stroke: "#f0e6d0", "stroke-width": 5 }); g.c(x + 60, 40, 7, "#f0e6d0"); }
        else g.linea("M" + (x + 38) + " 30 h44 M" + (x + 38) + " 42 h44 M" + (x + 38) + " 54 h44", "#f0e6d0", 3.5);
      }
      g.r(0, 0, 1200, 11, "#2b140b");
      [130, 360, 840, 1070].forEach((x) => farol(g, x, 62, 0.72, "#f0513f"));
      g.r(0, 208, 1200, 392, "#2b140b", { opacity: 0.45 });
    },

    /* Callejón de neón */
    tragamonedas(g) {
      g.r(0, 0, 1200, 600, g.degradado([0, "#120a2e", 0.55, "#3a1258", 1, "#6a1a5e"]));
      estrellas(g, 40, 160, 11);
      const casa = (x, w, y, c) => {
        g.r(x, y, w, 600 - y, c);
        for (let i = x + 14; i < x + w - 16; i += 30) for (let j = y + 18; j < 430; j += 36) if ((i * 7 + j * 3) % 5 > 1) g.r(i, j, 15, 20, (i + j) % 4 ? "#ffcf7a" : "#7be0ff", { opacity: 0.5 });
      };
      casa(0, 180, 130, "#1d0f38"); casa(170, 130, 70, "#26123f"); casa(290, 110, 180, "#1a0d30"); casa(800, 120, 170, "#1a0d30"); casa(905, 140, 60, "#26123f"); casa(1030, 170, 120, "#1d0f38");
      casa(440, 90, 250, "#2b1248"); casa(670, 90, 240, "#2b1248");
      const neon = (d, c, w, retraso) => { g.linea(d, c, (w || 5) * 3.4, { opacity: 0.22 }); g.linea(d, c, w || 5, { class: "es-neon", style: "animation-delay:-" + (retraso || 0) + "s", "stroke-linejoin": "round" }); g.linea(d, "#fff", (w || 5) * 0.34, { opacity: 0.85 }); };
      neon("M44 170 h92 v236 h-92 Z", "#ff4fa0", 5, 1); neon("M66 206 h48 l-26 62 M66 300 h48 l-26 62", "#ffd84d", 6, 2);
      neon("M206 110 q34 -26 62 0 q26 34 -31 78 q-57 -44 -31 -78", "#7be0ff", 5, 3); neon("M200 236 h74 M200 256 h74 M200 276 h46", "#ff4fa0", 4, 4);
      neon("M1064 160 h92 v246 h-92 Z", "#7be0ff", 5, 2.5); neon("M1110 190 l13 27 30 4 -22 21 5 30 -26 -14 -26 14 5 -30 -22 -21 30 -4 Z", "#ffd84d", 4, 1.5); neon("M1084 320 h52 M1084 342 h52 M1084 364 h52", "#ff4fa0", 5, 0.5);
      neon("M930 100 h86 l-20 30 20 30 h-86 Z", "#ff7a3c", 5, 3.5); neon("M944 200 v110 M972 200 v110 M1000 200 v110", "#9b7bff", 5, 0);
      neon("M420 62 C500 20 700 20 780 62", "#ff4fa0", 5, 1.2); neon("M440 82 C520 44 680 44 760 82", "#7be0ff", 3.5, 2.2);
    },

    /* Festival junto al río, con fuegos artificiales */
    ruleta(g) {
      g.r(0, 0, 1200, 600, g.degradado([0, "#0c1233", 0.6, "#2b2a63", 1, "#5a2f6a"]));
      estrellas(g, 70, 260, 5);
      [[190, 130, 92, "#ff6f8d", 0], [1010, 110, 104, "#ffd36b", 1.3], [395, 74, 56, "#7be0ff", 2.2], [800, 70, 60, "#c9a2ff", 3.1], [600, 170, 120, "#ff9a5c", 0.7]].forEach(([x, y, r, c, t]) =>
        g.grupo({ transform: "translate(" + x + " " + y + ")" }, (o) => o.grupo({ class: "es-fuego", style: "animation-delay:-" + t + "s" }, (f) => {
          for (let i = 0; i < 20; i++) {
            const a = (i * Math.PI) / 10, k = i % 2 ? 0.72 : 1, co = Math.cos(a) * r * k, si = Math.sin(a) * r * k;
            f.linea("M" + (co * 0.3).toFixed(0) + " " + (si * 0.3).toFixed(0) + " Q" + (co * 0.7).toFixed(0) + " " + (si * 0.7).toFixed(0) + " " + co.toFixed(0) + " " + (si + r * 0.08).toFixed(0), c, 2.6);
            f.c(co.toFixed(0), (si + r * 0.08).toFixed(0), 3.4, "#fff3c9");
          }
        })));
      montes(g, "C140 300 240 340 360 316 C520 284 640 340 800 312 C960 286 1060 330 1200 300", "#1a1740", 330);
      g.r(0, 372, 1200, 228, "#221c52");
      [392, 412, 436, 462].forEach((y, k) => { for (let x = (k * 47) % 90; x < 1200; x += 118) g.linea("M" + x + " " + y + " h" + (34 + k * 12), ["#ff9a5c", "#ffd36b", "#ff6f8d"][(x + k) % 3], 2.4, { opacity: 0.45 }); });
      g.p("M0 372 C200 300 400 300 600 372 Z M600 372 C800 300 1000 300 1200 372 Z", "none", { stroke: "#a5162f", "stroke-width": 11 });
      for (let x = 30; x < 1200; x += 44) { const t = ((x % 600) / 600) * 2 - 1, y = 318 + t * t * 54; g.r(x, y - 24, 4, 30, "#a5162f"); g.c(x + 2, y - 26, 5, "#ffd36b"); }
      g.linea("M0 30 Q150 84 300 44 T600 40 T900 44 T1200 30", "#1a1030", 3);
      [70, 150, 236, 330, 430, 770, 870, 965, 1050, 1130].forEach((x, i) => farol(g, x, 46 + (i % 2) * 12, 0.5, i % 2 ? "#ffb84d" : "#f0513f"));
    },

    /* Hipódromo al atardecer */
    carreras(g) {
      g.r(0, 0, 1200, 600, g.degradado([0, "#5b2a6e", 0.28, "#c2465f", 0.52, "#f59a4c", 0.72, "#ffd68a"]));
      g.c(600, 226, 104, "#fff0bd", { opacity: 0.35 }); g.c(600, 226, 82, "#fff3cf");
      nube(g, 90, 60, 1, "#f6b07a", 0.55); nube(g, 850, 46, 1.1, "#f6b07a", 0.5); nube(g, 360, 130, 0.7, "#ffdca3", 0.6); nube(g, 690, 160, 0.8, "#ffdca3", 0.55);
      montes(g, "C120 250 220 210 330 262 C420 300 520 262 620 282 C760 306 860 230 980 250 C1080 266 1140 240 1200 262", "#8a3b62", 290);
      montes(g, "C160 300 300 330 460 312 C640 292 800 330 980 308 C1080 296 1150 316 1200 306", "#5b2850", 324);
      [[0, 1], [1200, -1]].forEach(([x, l]) => g.grupo({ transform: "translate(" + x + " 0) scale(" + l + " 1)" }, (o) => {      // gradas a los dos lados
        o.p("M0 150 L260 196 V372 H0 Z", "#3b1a3e"); o.p("M-10 112 L296 176 V196 L-10 142 Z", "#c4203b", { stroke: ORO, "stroke-width": 2 });
        for (let f = 0; f < 5; f++) for (let i = 0; i < 12 - f; i++) o.c(12 + i * 21 + (f % 2) * 9, 222 + f * 29 + i * 0.6, 6.4, ["#ffd68a", "#f0a0b4", "#8fc4d8", "#f5ecd9", "#c9a2ff"][(i * 3 + f) % 5], { opacity: 0.85 });
        for (let f = 0; f < 5; f++) o.linea("M0 " + (234 + f * 29) + " H" + (256 - f * 4), "#250d2b", 7);
        [30, 120, 210].forEach((a, i) => { o.linea("M" + a + " " + (122 + i * 19) + " V" + (56 + i * 19), "#2a1030", 4); o.p("M" + a + " " + (58 + i * 19) + " q22 -9 44 2 q-18 10 0 22 q-24 -8 -44 2 Z", ["#ffd36b", "#4f8cff", "#3fbf6e"][i], { class: "es-ondea" }); });
      }));
      g.r(0, 360, 1200, 240, g.degradado([0, "#b9773f", 1, "#6d3b22"]));
      g.r(0, 352, 1200, 14, "#2f7d52"); g.linea("M0 344 H1200", "#fff6df", 6); for (let x = 20; x < 1200; x += 74) g.r(x, 342, 6, 30, "#fff6df");
      for (let y = 392; y < 600; y += 34) g.linea("M0 " + y + " H1200", "rgba(70,30,10,.25)", 3);
    },

    /* Gran salón: columnas doradas, cortinas y una araña */
    ruleta_europea(g) {
      g.r(0, 0, 1200, 600, g.degradado([0, "#5a1230", 1, "#2c0a20"]));
      for (let x = 30; x < 1200; x += 60) for (let y = 30; y < 420; y += 60) g.p("M" + x + " " + (y - 15) + " l11 15 -11 15 -11 -15 Z", "#dcb55c", { opacity: 0.09 });
      [[330, 0], [600, 1], [870, 0]].forEach(([x, centro]) => {
        const w = centro ? 92 : 74;
        g.p("M" + (x - w - 9) + " 400 V150 a" + (w + 9) + " " + (w + 9) + " 0 0 1 " + 2 * (w + 9) + " 0 V400 Z", ORO);
        g.p("M" + (x - w) + " 400 V150 a" + w + " " + w + " 0 0 1 " + 2 * w + " 0 V400 Z", g.degradado([0, "#141c48", 1, "#3c4d92"]));
        if (centro) { g.c(x + 24, 124, 27, "#fff3cf"); g.c(x + 24, 124, 42, "#fff3cf", { opacity: 0.18 }); }
        g.p("M" + (x - w) + " 400 V330 C" + (x - w / 2) + " 296 " + x + " 340 " + (x + w) + " 312 V400 Z", "#16203f");
        copa(g, x - w * 0.42, 306, 23, ["#e58aa6", "#f0a0b4", "#c96f8a"], x);
        g.linea("M" + x + " " + (150 - w) + " V400 M" + (x - w) + " 220 h" + 2 * w, ORO, 4);
      });
      [[190, 1], [462, 0], [738, 0], [1010, 1]].forEach(([x]) => { g.r(x - 17, 40, 34, 380, g.degradado([0, "#f2d796", 0.5, "#c99c45", 1, "#94712a"])); [-8, 0, 8].forEach((k) => g.linea("M" + (x + k) + " 62 V400", "rgba(90,55,0,.35)", 2)); g.r(x - 27, 30, 54, 15, ORO); g.r(x - 24, 402, 48, 18, ORO); });
      [[0, 1], [1200, -1]].forEach(([x, l]) => g.grupo({ transform: "translate(" + x + " 0) scale(" + l + " 1)" }, (o) => {
        o.p("M0 0 H176 C170 120 130 190 62 236 C96 320 104 380 110 470 H0 Z", "#a5162f"); o.p("M40 0 H64 C62 110 50 180 26 236 C40 330 46 390 48 470 H30 C26 380 20 320 8 236 C30 170 40 100 40 0 Z M104 0 H126 C122 100 96 170 52 226 C84 160 100 90 104 0 Z", "#7d1230"); o.p("M4 226 q32 22 64 2 l4 16 q-36 22 -70 0 Z", ORO);
      }));
      g.r(0, 0, 1200, 26, "#7d1230"); for (let x = 0; x < 1200; x += 60) g.p("M" + x + " 24 h60 q-30 46 -60 0 Z", x % 120 ? "#a5162f" : "#c4203b", { stroke: ORO, "stroke-width": 1.6 });
      g.grupo({ class: "es-mece lento" }, (o) => {       // la araña
        o.linea("M600 0 V58", ORO, 5); o.c(600, 82, 96, "#ffd98a", { opacity: 0.13 });
        o.linea("M520 88 Q600 130 680 88 M548 82 Q600 108 652 82 M600 56 V112", ORO, 5);
        [520, 548, 600, 652, 680].forEach((x, i) => { const y = [88, 82, 76, 82, 88][i]; o.r(x - 4, y - 24, 8, 22, "#fff6df"); o.e(x, y - 31, 4.5, 9, "#ffb84d"); });
        [536, 568, 600, 632, 664].forEach((x, i) => o.p("M" + x + " " + [106, 114, 117, 114, 106][i] + " l5 9 -5 9 -5 -9 Z", "#cfe6ff"));
      });
    },

    /* Cielo abierto: la plataforma del cohete */
    crash(g) {
      g.r(0, 0, 1200, 600, g.degradado([0, "#070818", 0.5, "#16194a", 0.8, "#4b2a72", 1, "#a24a72"]));
      estrellas(g, 150, 420, 23);
      g.linea("M40 120 C300 10 700 330 1180 60", "#8f9be0", 74, { opacity: 0.07 }); g.linea("M40 120 C300 10 700 330 1180 60", "#c9d2ff", 26, { opacity: 0.07 });
      g.c(196, 122, 62, "#f0b268"); g.p("M140 96 q56 20 114 2 M136 128 q60 22 122 0 M146 156 q50 16 100 0", "none", { stroke: "#c97a45", "stroke-width": 9 });
      g.grupo({ transform: "rotate(-16 196 122)" }, (o) => { o.p("M100 122 a96 20 0 0 0 192 0 a96 20 0 0 1 -192 0 Z", "none"); o.linea("M134 118 C60 132 100 158 196 148 C300 138 330 108 258 110", "#ffe0ae", 8); });
      g.c(1010, 112, 48, "#dfe6f5"); [[994, 98, 11], [1028, 126, 8], [1016, 86, 5]].forEach(([x, y, r]) => g.c(x, y, r, "#b4bed6"));
      g.grupo({ class: "es-fugaz" }, (o) => o.linea("M820 60 l-96 34", "#fff6df", 3));
      montes(g, "C120 410 200 448 330 430 C470 410 560 456 700 436 C860 412 1000 452 1200 420", "#22133f", 450);
      [[90, 430], [1100, 424]].forEach(([x, y]) => { [0, 1, 2].forEach((k) => { g.r(x - 20 + k * 4, y - 26 - k * 26, 40 - k * 8, 26, "#150b2b"); g.p("M" + (x - 38 + k * 6) + " " + (y - 24 - k * 26) + " q12 -2 18 -12 h" + (40 - k * 12) + " q6 10 18 12 Z", "#150b2b"); }); });
      [[0, 0.9], [210, 1.2], [520, 1], [800, 1.3], [1040, 0.9]].forEach(([x, k], i) => nube(g, x - 40, 470 + (i % 2) * 22, k, "#8a4f8f", 0.55));
    },

    /* Santuario de la fortuna */
    raspa(g) {
      g.r(0, 0, 1200, 600, g.degradado([0, "#2f3f7f", 0.45, "#b06a93", 0.8, "#f5b99a"]));
      g.c(600, 200, 76, "#fff0cf", { opacity: 0.9 });
      montes(g, "C160 250 260 300 420 272 C560 250 660 300 820 270 C960 246 1080 290 1200 262", "#6a4b86", 300);
      g.r(0, 388, 1200, 212, "#5a4660"); g.p("M470 388 H730 L860 600 H340 Z", "#b9a7ae"); for (let y = 400; y < 600; y += 26) g.linea("M" + (470 - (y - 388) * 0.6) + " " + y + " H" + (730 + (y - 388) * 0.6), "#8d7a8a", 2.5);
      [[150, 150, 92, 8], [1050, 146, 96, 14]].forEach(([x, y, r, s]) => { g.linea("M" + x + " 400 C" + (x + 8) + " 320 " + (x - 16) + " 270 " + x + " 190 M" + x + " 290 q-30 -30 -60 -46 M" + (x - 4) + " 260 q34 -30 56 -36", "#2c1626", 15); copa(g, x, y, r, ["#f7bccb", "#f0a0b4", "#ffd9e2"], s); });
      g.r(388, 96, 30, 300, "#d6402f"); g.r(782, 96, 30, 300, "#d6402f"); g.r(384, 372, 38, 24, TINTA); g.r(778, 372, 38, 24, TINTA); g.r(340, 128, 520, 21, "#d6402f"); g.r(584, 84, 32, 46, ORO);
      g.p("M296 50 Q600 88 904 50 L896 90 Q600 116 304 90 Z", "#d6402f"); g.p("M288 36 Q600 76 912 36 L906 58 Q600 92 294 58 Z", TINTA);
      g.linea("M402 158 Q600 200 798 158", "#e6d2a4", 11); [470, 535, 600, 665, 730].forEach((x, i) => g.p("M" + x + " " + [176, 184, 187, 184, 176][i] + " l9 12 -11 9 11 11 -11 11", "none", { stroke: "#fffaf0", "stroke-width": 5 }));
      [[0, 1], [1200, -1]].forEach(([x, l]) => g.grupo({ transform: "translate(" + x + " 0) scale(" + l + " 1)" }, (o) => {     // tendedero de suertes y placas ema
        o.linea("M196 400 V276 M344 400 V276", "#4a2617", 9); o.linea("M186 296 H354 M186 336 H354", "#4a2617", 6);
        for (let i = 0; i < 9; i++) o.p("M" + (202 + i * 16) + " 294 l5 24 5 -24 Z", "#fffaf0"); for (let i = 0; i < 5; i++) { o.p("M" + (204 + i * 28) + " 348 l11 -9 11 9 v20 h-22 Z", "#dba25c", { stroke: "#7a4526", "stroke-width": 1.5 }); o.c(215 + i * 28, 357, 4, "#c4203b"); }
      }));
    },

    /* Montañas y bosque de bambú alrededor de la torre */
    torre(g) {
      g.r(0, 0, 1200, 600, g.degradado([0, "#0d1b3a", 0.6, "#2c5a6e", 1, "#5f8f86"]));
      estrellas(g, 70, 240, 31);
      g.c(930, 110, 54, "#fff3cf"); g.c(930, 110, 82, "#fff3cf", { opacity: 0.15 });
      montes(g, "L150 210 L260 300 L390 170 L560 320 L720 220 L860 318 L1010 200 L1200 320", "#2b5268", 330);
      montes(g, "L120 300 L280 360 L440 290 L640 380 L820 300 L1000 372 L1200 296", "#1d3d50", 390);
      nube(g, 120, 280, 1.3, "#a9d0cf", 0.28); nube(g, 760, 300, 1.5, "#a9d0cf", 0.25); nube(g, 420, 350, 1.2, "#a9d0cf", 0.22);
      const cana = (x, c, k) => { for (let y = 600; y > -40; y -= 78 * k) g.r(x, y - 74 * k, 17 * k, 74 * k, c, { rx: 4 }); [70, 190, 320, 440].forEach((y, i) => { const l = (i + x) % 2 ? 1 : -1; for (let j = 0; j < 4; j++) g.p("M" + (x + 8) + " " + (y + j * 7) + " q" + l * 34 + " " + (-14 + j * 15) + " " + l * 74 * k + " " + (4 + j * 19) + " q" + -l * 40 + " " + -(2 + j * 3) + " " + -l * 74 * k + " " + -(4 + j * 19) + " Z", c); }); };
      [[18, "#1f5a45", 1.1], [84, "#2f7d57", 0.9], [150, "#1a4a3c", 0.75], [216, "#25684c", 1], [1160, "#1f5a45", 1.1], [1092, "#2f7d57", 0.9], [1030, "#1a4a3c", 0.75], [966, "#25684c", 1]].forEach((a) => cana(...a));
    },

    /* Jardín con arces, puente y linterna de piedra */
    pesca(g) {
      g.r(0, 0, 1200, 600, g.degradado([0, "#274a6e", 0.45, "#7f8fa0", 0.75, "#e8b98a"]));
      montes(g, "C160 130 300 200 460 160 C640 116 780 190 960 150 C1080 124 1150 160 1200 140", "#4f6f7c", 210);
      montes(g, "C180 226 360 262 560 236 C760 212 980 262 1200 226", "#2f5a4e", 270);
      g.r(0, 296, 1200, 304, "#2b5245");
      g.p("M440 306 Q600 196 760 306", "none", { stroke: "#c4203b", "stroke-width": 13 }); g.p("M440 272 Q600 162 760 272", "none", { stroke: "#c4203b", "stroke-width": 7 }); [470, 520, 560, 600, 640, 680, 730].forEach((x) => { const t = (x - 600) / 160, y = 251 + t * t * 55; g.r(x - 3, y - 36, 7, 42, "#c4203b"); g.c(x + 0.5, y - 38, 5, ORO); });
      [[130, 110, 112, ["#e2483f", "#c4203b", "#f08a3c"], 4], [1080, 104, 118, ["#f08a3c", "#e2483f", "#ffb84d"], 9]].forEach(([x, y, r, c, s]) => { g.linea("M" + x + " 360 C" + (x + 14) + " 290 " + (x - 18) + " 220 " + x + " 140 M" + x + " 250 q-44 -30 -70 -54 M" + x + " 220 q44 -30 66 -60", "#26131a", 17); copa(g, x, y, r, c, s); });
      [[300, 330], [906, 334]].forEach(([x, y]) => { g.p("M" + (x - 17) + " " + y + " l6 -40 h22 l6 40 Z", "#8b8a93"); g.r(x - 24, y - 70, 48, 30, "#a5a4ad"); g.r(x - 11, y - 64, 22, 18, "#ffd98a"); g.p("M" + (x - 38) + " " + (y - 68) + " q28 -6 38 -24 q10 18 38 24 Z", "#6f6e78"); });
      [[70, 372, 62], [232, 384, 44], [1130, 374, 64], [986, 386, 42]].forEach(([x, y, r]) => { g.e(x, y, r, r * 0.55, "#3f7a52"); g.e(x - r * 0.2, y - r * 0.14, r * 0.6, r * 0.3, "#569a62"); });
    },
  };

  function crear(id) {
    const s = svg("svg", { viewBox: "0 0 1200 600", preserveAspectRatio: "xMidYMin slice", class: "escena", "aria-hidden": "true" });
    (ESCENAS[id] || ESCENAS.blackjack)(pincel(s));
    return s;
  }

  function poner(id) {                                 // viste el fondo de la mesa; la llama entrarMesa() en app.js
    const fieltro = document.querySelector(".fieltro");
    let capa = fieltro.querySelector(".lugar");
    if (!capa) { capa = el("div", "lugar"); fieltro.prepend(capa); }
    if (fieltro.dataset.juego !== id) { capa.replaceChildren(crear(id), el("div", "tablon")); fieltro.dataset.juego = id; Luces.montar(capa, id); }
    capa.querySelector(".escena").style.transform = "";
    document.body.dataset.lugar = id;
    if ($("crupier")) $("crupier").style.top = "";
    if (!medidor) {                                    // la bandeja mide distinto en cada pantalla: el CSS la necesita exacta
      medidor = new ResizeObserver(() => { if ($("apuesta").offsetHeight) fieltro.style.setProperty("--bandeja", $("apuesta").offsetHeight + "px"); sentar(); });
      medidor.observe($("apuesta"));
      medidor.observe($("tablero"));
    }
  }

  // En la ruleta europea el zorro se sienta detrás del tapete, esté donde esté
  function sentar() {
    const c = $("crupier"), tapete = document.querySelector(".tapete-caja");
    if (!c || c.hidden) return;
    c.style.top = tapete && innerWidth >= 1000 ? Math.max(0, $("tablero").offsetTop + tapete.offsetTop - c.offsetHeight + 4) + "px" : "";
  }

  return { poner, sentar, crear, pincel, estrellas, nube, tejado, farol, copa, azar };
})();

/* ================= Puertas corredizas de papel ================= */
// Se cierran, por detrás cambia la pantalla y se abren. Con las animaciones apagadas el cambio es directo.
const Puertas = (() => {
  let enMarcha = false;
  function hoja(lado) {
    const h = el("div", "puerta " + lado);
    h.append(el("i", "panel-papel"), el("i", "tirador"));
    return h;
  }
  function cruzar(cambiar) {
    if (enMarcha) return;
    if (reducir) return cambiar();
    enMarcha = true;
    const marco = el("div", "puertas");
    marco.setAttribute("aria-hidden", "true");
    marco.append(hoja("izq"), hoja("der"));
    document.body.appendChild(marco);
    sonar("corrediza");
    setTimeout(() => {
      try { cambiar(); } finally {
        requestAnimationFrame(() => marco.classList.add("abre"));
        setTimeout(() => { marco.remove(); }, 620);
        setTimeout(() => { enMarcha = false; }, 200);
      }
    }, 290);
  }
  return { cruzar };
})();
