"use strict";
/*
  Torre del dragón: tres puertas por piso. El servidor decide dónde duermen los dragones después de
  recibir tu elección; aquí se abre la puerta, se enseña el piso y la cámara sube.
*/
const TORRE_PUERTAS = ["izquierda", "centro", "derecha"];
const TORRE_ALTO = 104;                          // px de cada piso; igual que --piso en juegos.css
/* Solo para dibujar la torre antes de la primera apuesta: después manda la tabla del servidor (Torre.java). */
let torreTablas = { normal: [144, 216, 324, 486, 729, 1093, 1640, 2460], dificil: [288, 864, 2592, 7776, 23328] };

function dibujarDragon(despierto) {
  const s = svg("svg", { viewBox: "0 0 120 112", class: "tr-dragon" + (despierto ? " despierto" : ""), "aria-hidden": "true" });
  const en = (d, fill, mas) => s.appendChild(svg("path", Object.assign({ d, fill, stroke: "#1d0f14", "stroke-width": 3, "stroke-linejoin": "round", "stroke-linecap": "round" }, mas)));
  en("M22 74 Q2 60 12 34 Q16 48 26 50 Q18 34 30 22 Q32 38 42 42 L78 42 Q88 38 90 22 Q102 34 94 50 Q104 48 108 34 Q118 60 98 74 Z", "#d9a441");   // melena
  en("M42 36 Q34 20 22 14 Q24 4 34 4 Q34 12 42 16 Q52 22 54 36 Z M78 36 Q86 20 98 14 Q96 4 86 4 Q86 12 78 16 Q68 22 66 36 Z", "#f3e4c0");          // cuernos
  en("M30 52 Q32 30 60 30 Q88 30 90 52 Q92 72 80 80 Q82 104 60 104 Q38 104 40 80 Q28 72 30 52 Z", "#2c9c78");
  en("M44 78 Q46 68 60 68 Q74 68 76 78 Q78 100 60 100 Q42 100 44 78 Z", "#7fd0a4", { "stroke-width": 2.4 });
  en("M52 80 q3-5 5 0 M63 80 q3-5 5 0", "none", { "stroke-width": 2.6 });
  if (despierto) {
    en("M36 50 L56 56 Q52 68 42 66 Q36 62 36 50 Z M84 50 L64 56 Q68 68 78 66 Q84 62 84 50 Z", "#ffe14d", { "stroke-width": 2.6 });
    en("M47 55 V65 M73 55 V65", "none", { "stroke-width": 3.4 });
    en("M34 45 L57 53 M86 45 L63 53", "none", { "stroke-width": 5 });
    en("M47 88 Q60 82 73 88 Q72 101 60 101 Q48 101 47 88 Z", "#6c1029", { "stroke-width": 2.4 });
    en("M50 87 l3 6 3-6 M64 87 l3 6 3-6", "#fff", { "stroke-width": 1.6 });
  } else {
    en("M38 58 Q46 66 55 58 M65 58 Q74 66 82 58", "none", { "stroke-width": 3.4 });
    en("M50 92 Q60 97 70 92", "none", { "stroke-width": 2.6 });
  }
  en("M42 84 Q24 82 16 96 M78 84 Q96 82 104 96", "none", { stroke: "#d9a441", "stroke-width": 3 });
  return s;
}

function aleroTorre() {
  const s = svg("svg", { viewBox: "0 0 400 26", preserveAspectRatio: "none", class: "tr-alero", "aria-hidden": "true" });
  s.append(svg("path", { d: "M0 25 Q32 20 46 3 H354 Q368 20 400 25 Z", class: "teja" }), svg("path", { d: "M4 24.500 Q34 20 47 5 M396 24.500 Q366 20 353 5 M0 25 H400", class: "filo" }));
  return s;
}

function puertaTorre(i, activa, alElegir) {
  const p = el(activa ? "button" : "div", "tr-puerta");
  if (activa) {
    p.type = "button";
    p.dataset.accion = TORRE_PUERTAS[i];
    p.setAttribute("aria-label", "Abrir la puerta " + ["de la izquierda", "del centro", "de la derecha"][i]);
    p.addEventListener("click", () => alElegir(TORRE_PUERTAS[i]));
  }
  p.append(el("span", "tr-hueco"), el("span", "tr-hoja"));
  return p;
}

// Enseña lo que había: la puerta elegida se abre del todo y las demás dejan ver a su dragón dormido
function abrirPuertas(piso, h) {
  piso.querySelectorAll(".tr-puerta").forEach((p, i) => {
    const elegida = i === h.elegida, dragon = h.dragones.includes(i);
    p.classList.remove("cruje");
    if (elegida || dragon) p.classList.add("abierta");
    if (elegida) p.classList.add(dragon ? "ataque" : "segura");
    if (dragon && !p.querySelector(".tr-dragon")) p.querySelector(".tr-hueco").appendChild(dibujarDragon(elegida));
  });
  piso.classList.add("visto");
}

function renderTorre(e, cont) {
  const d = e ? e.datos : null, hist = d ? d.historial : [];
  if (d) torreTablas = d.tablas;
  const modo = hist.length ? d.modo : sesion.torreModo || "normal";
  const tabla = torreTablas[modo], enCurso = !!e && !e.terminada;
  const nuevo = hist.length > (sesion.vistas.torre || 0);          // hay un piso que todavía no se ha enseñado
  sesion.vistas.torre = hist.length;
  const superados = d ? d.superados : 0;
  const x = (c) => formatoX(c).replace(".", ",");

  const caja = el("div", "torre " + modo);
  const escala = el("ol", "tr-escala");
  tabla.slice().reverse().forEach((c, k) => {
    const n = tabla.length - k;
    const li = el("li", null, x(c));
    li.dataset.piso = String(n);
    escala.appendChild(li);
  });

  const ventana = el("div", "tr-ventana"), cielo = el("div", "tr-cielo"), cuerpo = el("div", "tr-cuerpo");
  cielo.append(el("i", "tr-luna"));
  const tormenta = crearTormenta(ventana);
  const elegir = (accion) => {
    const h = [...cuerpo.children].find((p) => p.dataset.piso === String(superados + 1));
    if (h) h.querySelector('[data-accion="' + accion + '"]').classList.add("cruje");
    sonar("crujido");
    ejecutar(() => api(rutaAccion(sesion.rondaId), "POST", { accion, parametros: hist.length ? {} : { modo } }));
  };
  const pisos = tabla.map((_, k) => {
    const p = el("div", "tr-piso");
    p.dataset.piso = String(k + 1);
    p.style.setProperty("--k", k);
    const pared = el("div", "tr-pared");
    TORRE_PUERTAS.forEach((__, i) => pared.appendChild(puertaTorre(i, enCurso && k === superados, elegir)));
    p.append(aleroTorre(), pared);
    if (hist[k] && !(nuevo && k === hist.length - 1)) abrirPuertas(p, hist[k]);
    return p;
  });
  const cima = el("div", "tr-cima");
  cima.append(aleroTorre(), el("i", "tr-perla"));
  cuerpo.append(el("div", "tr-suelo"), ...pisos, cima);
  ventana.append(cielo, tormenta.nodo, cuerpo);

  const camara = (piso) => {                     // el piso en juego queda en el segundo hueco de la ventana
    cuerpo.style.transform = "translateY(" + Math.max(0, piso - 1) * TORRE_ALTO + "px)";
    cielo.style.transform = "translateY(" + (piso / tabla.length) * 50 + "%)";
    tormenta.furia(piso / tabla.length);         // cuanto más alto, más tormenta
  };
  const marcar = (n) => {
    escala.querySelectorAll("li").forEach((li) => {
      const p = Number(li.dataset.piso);
      li.className = p <= n ? "hecho" : p === n + 1 && enCurso ? "actual" : "";
    });
    pisos.forEach((p, k) => { p.classList.toggle("activo", enCurso && k === n); p.classList.toggle("conquistado", k < n); });
  };

  const pie = el("div", "tr-pie");
  const llenarPie = () => {
    if (enCurso && superados > 0) {
      const b = el("button", "tr-cobrar", "Cobrar " + d.premio.toLocaleString("es", MILES));
      b.type = "button";
      b.dataset.accion = "cobrar";
      b.addEventListener("click", () => ejecutar(() => api(rutaAccion(sesion.rondaId), "POST", { accion: "cobrar", parametros: {} })));
      pie.append(b, el("span", null, "o sube a por " + x(tabla[superados])));
      return;
    }
    const grupo = el("div", "tr-modos");
    grupo.setAttribute("role", "group");
    grupo.setAttribute("aria-label", "Dificultad");
    [["normal", "Normal", "1 dragón por piso"], ["dificil", "Difícil", "2 dragones por piso"]].forEach(([id, nombre, detalle]) => {
      const b = el("button", "tr-modo" + (id === (sesion.torreModo || "normal") ? " elegido" : ""));
      b.type = "button";
      b.dataset.modo = id;
      b.setAttribute("aria-pressed", String(id === (sesion.torreModo || "normal")));
      b.append(el("strong", null, nombre), el("small", null, detalle));
      b.addEventListener("click", () => {
        sesion.torreModo = id;
        sonar("tic");
        cont.replaceChildren();
        renderTorre(enCurso ? e : null, cont);
      });
      grupo.appendChild(b);
    });
    pie.appendChild(grupo);
  };

  caja.append(escala, ventana, pie);
  cont.appendChild(caja);
  if (!nuevo) {
    camara(e && e.terminada && superados < hist.length ? superados : Math.min(superados, tabla.length - 1));
    marcar(superados);
    llenarPie();
    return null;
  }

  // Animación: la puerta cruje, se abre y, si es segura, la cámara sube un piso
  const ultimo = hist[hist.length - 1], piso = pisos[hist.length - 1], murio = ultimo.dragones.includes(ultimo.elegida);
  const antes = hist.length - 1;
  camara(antes);
  marcar(antes);
  return (async () => {
    const elegida = piso.querySelectorAll(".tr-puerta")[ultimo.elegida];
    elegida.classList.add("cruje");
    Luces.sala(hist.length >= 4 ? "tension" : "accion");
    await pausa(reducir ? 0 : Recompensas.enFiebre() ? 280 : 520);
    abrirPuertas(piso, ultimo);
    if (murio) { sonar("rugido"); caja.classList.add("tiembla-todo"); tormenta.rayo(true); escupirFuego(ventana, elegida); }
    else { sonar("portal", { nota: hist.length }); abrirLuz(ventana, elegida); }
    await pausa(reducir ? 0 : murio ? 1100 : 560);
    if (!murio) {
      cuerpo.classList.add("sube");
      cielo.classList.add("sube");
      camara(e.terminada ? tabla.length : superados);
    }
    marcar(superados);
    llenarPie();
    if (e.terminada) Luces.final(e); else Luces.sala("");
    await pausa(reducir || murio ? 0 : 380);
  })();
}

function arteTorre() {
  const s = svg("svg", { viewBox: "0 0 200 150", class: "arte-pagoda", "aria-hidden": "true" });
  [[30, 118, 140], [44, 82, 112], [58, 46, 84]].forEach(([x, y, w], n) => {
    s.append(svg("rect", { x: x + 14, y: y + 10, width: w - 28, height: 30, fill: "#a5202f", stroke: "#1d0f14", "stroke-width": 2.5 }));
    [0, 1, 2].forEach((i) => s.append(svg("path", { d: "M" + (x + w / 2 - 9 + (i - 1) * (w - 40) / 3) + " " + (y + 40) + "v-15a9 9 0 0 1 18 0v15z", fill: n === 1 && i === 1 ? "#ffe39a" : "#3a1420", stroke: "#1d0f14", "stroke-width": 2 })));
    s.append(svg("path", { d: "M" + (x - 8) + " " + (y + 12) + "Q" + (x + 10) + " " + (y + 8) + " " + (x + 16) + " " + (y - 6) + "H" + (x + w - 16) + "Q" + (x + w - 10) + " " + (y + 8) + " " + (x + w + 8) + " " + (y + 12) + "Z", fill: "#24524d", stroke: "#dcb55c", "stroke-width": 2 }));
  });
  s.append(svg("path", { d: "M100 40V14", stroke: "#dcb55c", "stroke-width": 4 }), svg("circle", { cx: 100, cy: 13, r: 7, fill: "#ffe39a", stroke: "#1d0f14", "stroke-width": 2 }));
  return s;
}
