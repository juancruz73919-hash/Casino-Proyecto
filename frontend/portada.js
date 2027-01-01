"use strict";
/*
  La portada: la cámara avanza por una calle de noche, los letreros se encienden uno a uno y se abre la puerta del casino.
  Es un teatrillo de papel: cada par de casas está a una distancia 'd' de la cámara y su tamaño es ref / (d + c),
  donde c es lo que le falta a la cámara por andar (4 al empezar, 0 al llegar, negativo al entrar por la puerta).
*/
const Portada = (() => {
  const LEJOS = 4, DURA = 4300;
  const CASAS = [                                      // d · izquierda y derecha: [techo, muro, color, letrero]
    { d: -2.9, ref: 1, izq: ["tejas", "#3a2050", "#3a2a66", ""], der: ["noren", "#4a2617", "#22305e", ""] },
    { d: -1.3, ref: 1, izq: ["toldo", "#56234a", "#d8608a", "Hanafuda"], der: ["tejas", "#6b2a2a", "#b8321f", "Raspa"] },
    { d: 1, ref: 1, izq: ["noren", "#4a2617", "#22305e", "Dados"], der: ["neon", "#26123f", "#ff4fa0", "Tragamonedas"] },
    { d: 1.6, ref: 1.6, izq: ["neon", "#16194a", "#7be0ff", "Cohete"], der: ["toldo", "#4f2a3c", "#2f7d52", "Carreras"] },
    { d: 2.4, ref: 2.4, izq: ["tejas", "#5a1230", "#7d1230", "Ruleta"], der: ["noren", "#1d4a4a", "#1f7f84", "Koi"] },
  ];
  const LUZ = ["#ffb84d", "#ff5f8f", "#7be0ff", "#ffd766", "#8ff0b4"];
  let capas = [], marco = 0, enCine = false;

  function casa([techo, muro, color, letrero], lado, k) {
    const c = el("div", "pt-casa " + lado), cuerpo = el("div", "pt-muro");
    c.style.setProperty("--muro", muro);
    for (let i = 0; i < 6; i++) cuerpo.appendChild(el("i", (i * 7 + k) % 3 ? "" : "apagada"));
    const t = dibujarTecho(techo, color);
    c.append(cuerpo, t, el("span", "pt-farol"));
    if (letrero) { const l = el("span", "pt-letrero", letrero); l.style.setProperty("--neon", LUZ[k % LUZ.length]); c.appendChild(l); }
    return c;
  }
  function cieloPortada() {
    const s = svg("svg", { viewBox: "0 0 1200 600", preserveAspectRatio: "xMidYMid slice", class: "pt-cielo" }), g = Escenas.pincel(s);
    g.r(0, 0, 1200, 600, g.degradado([0, "#0b0c2c", 0.34, "#2c1a54", 0.52, "#7a2f5e", 1, "#1a0c26"]));
    Escenas.estrellas(g, 120, 260, 23);
    Escenas.nube(g, 130, 90, 0.8, "#6a5a9c", 0.3); Escenas.nube(g, 880, 120, 0.9, "#6a5a9c", 0.3);
    return s;
  }
  function fachada() {                                 // el casino: tejado doble, columnas rojas y farolillos
    const s = svg("svg", { viewBox: "0 0 800 620", class: "pt-fachada" }), g = Escenas.pincel(s), oro = "#dcb55c", tinta = "#170d1e";
    const tejado = (x1, x2, y, h, sale) => {
      g.p("M" + (x1 - sale) + " " + (y + h) + " Q" + (x1 - sale * 0.2) + " " + (y + h * 0.8) + " " + (x1 + 18) + " " + y + " H" + (x2 - 18) + " Q" + (x2 + sale * 0.2) + " " + (y + h * 0.8) + " " + (x2 + sale) + " " + (y + h) + " V" + (y + h + 13) + " H" + (x1 - sale) + " Z", "#31205a", { stroke: oro, "stroke-width": 3 });
      for (let x = x1 + 30; x < x2 - 20; x += 17) g.linea("M" + x + " " + (y + 4) + " L" + (400 + (x - 400) * 1.1).toFixed(0) + " " + (y + h - 4), "rgba(0,0,0,.3)", 3);
      for (let x = x1 - sale + 9; x < x2 + sale; x += 18) g.c(x, y + h + 7, 5.6, tinta);
      g.r(x1 + 6, y - 9, x2 - x1 - 12, 12, tinta, { rx: 6 });
    };
    g.r(196, 226, 408, 70, "#7d1230"); for (let x = 214; x < 590; x += 34) g.r(x, 244, 20, 34, "#ffcf7a", { opacity: 0.85 });
    tejado(190, 610, 168, 56, 62);
    g.p("M384 158 q-16 -32 -44 -26 q16 8 18 26 Z M416 158 q16 -32 44 -26 q-16 8 -18 26 Z", oro);
    g.r(84, 350, 632, 270, "#5a1026"); g.r(84, 350, 632, 270, g.degradado([0, "rgba(0,0,0,.5)", 0.4, "rgba(0,0,0,0)"]));
    for (const x of [96, 200, 566, 670]) { g.r(x, 346, 34, 274, "#c4203b"); g.r(x, 346, 11, 274, "#e85068", { opacity: 0.6 }); g.r(x - 4, 352, 42, 13, oro); g.r(x - 4, 600, 42, 20, tinta); }
    for (const x of [140, 610]) { g.r(x, 420, 50, 130, "#2a0c1c", { stroke: oro, "stroke-width": 2.5 }); g.r(x + 5, 425, 40, 120, "#ffcf7a", { opacity: 0.8 }); g.linea("M" + (x + 25) + " 425 V545 M" + (x + 5) + " 455 h40 M" + (x + 5) + " 485 h40 M" + (x + 5) + " 515 h40", "#5a1a1a", 3); }
    tejado(80, 720, 290, 62, 74);
    for (const x of [52, 176, 624, 748]) Escenas.farol(g, x, 376, 0.62, "#ffb84d");
    return s;
  }

  function construir() {
    const mundo = $("pt-mundo"), casino = $("pt-casino");
    if (!mundo || capas.length) return;
    mundo.append(cieloPortada(), el("div", "pt-suelo"));
    casino.querySelector(".portada-cartas").after(fachada());
    capas = [{ nodo: casino, d: 3.2, ref: 3.2 }];
    CASAS.slice().reverse().forEach((x, i) => {
      const nodo = el("div", "pt-capa" + (x.ref > 2 ? " fondo" : "")), d = x.ref;
      nodo.style.setProperty("--d", String(d));
      nodo.append(casa(x.izq, "izq", i * 2), casa(x.der, "der", i * 2 + 1));
      mundo.appendChild(nodo);
      capas.push({ nodo, d: x.d, ref: x.ref });
    });
    // el orden en que se encienden: de los que quedan más cerca a los del fondo
    mundo.parentNode.querySelectorAll(".pt-capa").forEach((c, i, todas) => c.querySelectorAll(".pt-casa").forEach((h, k) => h.style.setProperty("--orden", String((todas.length - 1 - i) * 2 + k))));
    colocar(0);
    if (reducir) return encendida();
    let yaVista = false;
    try { yaVista = sessionStorage.getItem("casino.portada") === "1"; sessionStorage.setItem("casino.portada", "1"); } catch (e) { /* sin almacenamiento */ }
    if (yaVista) encendida(); else cine();
  }

  function colocar(c) {
    capas.forEach(({ nodo, d, ref }) => {
      const z = d + c;
      nodo.style.visibility = z < 0.16 ? "hidden" : "";
      if (z < 0.16) return;
      nodo.style.transform = Math.abs(ref / z - 1) < 0.0005 ? "" : "scale(" + (ref / z).toFixed(4) + ")";
      nodo.style.opacity = z < 0.55 ? ((z - 0.16) / 0.39).toFixed(2) : "";   // las que pasan rozando se desvanecen
    });
  }
  function encendida() { enCine = false; cancelAnimationFrame(marco); colocar(0); const p = $("portada"); p.classList.remove("en-cine"); p.classList.add("encendida", "lista"); }

  function cine() {
    const p = $("portada"), inicio = performance.now() + 350;
    enCine = true;
    p.classList.add("en-cine");
    colocar(LEJOS);
    requestAnimationFrame(() => p.classList.add("encendida"));
    const saltar = () => { if (enCine) encendida(); document.removeEventListener("keydown", saltar); p.removeEventListener("pointerdown", saltar); };
    p.addEventListener("pointerdown", saltar);
    document.addEventListener("keydown", saltar);
    const paso = (ahora) => {
      if (!enCine) return;
      const q = Math.min(1, Math.max(0, (ahora - inicio) / DURA));
      colocar(LEJOS * (1 - (q < 0.5 ? 2 * q * q * 0.9 + q * 0.1 : 1 - Math.pow(1 - q, 2.3) * 2.216)));   // arranca suave y frena al llegar
      if (q >= 1) return saltar();
      marco = requestAnimationFrame(paso);
    };
    marco = requestAnimationFrame(paso);
    setTimeout(saltar, DURA + 700);                    // por si la pestaña estaba dormida
  }

  // Entrar: las puertas se abren de par en par y la cámara cruza hacia la luz
  function entrar(cambiar) {
    if (reducir || !capas.length) return cambiar();
    if (enCine) encendida();
    const p = $("portada"), luz = el("div", "pt-luz");
    if (p.classList.contains("entrando")) return;
    p.classList.add("entrando");
    document.body.appendChild(luz);
    sonar("corrediza");
    const fin = () => {
      try { cambiar(); } finally {
        p.classList.remove("entrando");
        colocar(0);
        luz.classList.add("fuera");
        setTimeout(() => luz.remove(), 700);
      }
    };
    reproducir(p, 640, (t) => { const q = t / 640; colocar(-2.55 * q * q); }).then(fin);
  }
  return { construir, entrar };
})();
