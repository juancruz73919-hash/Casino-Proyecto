"use strict";
/*
  El zorro crupier: parpadea, sigue con la mirada lo que pasa en la mesa y reacciona a cada partida.
  Ánimos: normal · feliz · asombro · mueca · guino. Lo usan el crupier y el reto del zorro (jefe.js).
  A cualquier zorro se le puede acariciar pasando el cursor por encima: cierra los ojos, mueve las orejas y suelta corazones.
*/
const Zorro = (() => {
  const ANIMOS = ["feliz", "asombro", "mueca", "guino"];
  const FRASES = {
    pierde: ["¡La casa gana!", "Otra vez será…", "Je, je, je.", "Gracias por jugar."],
    gana: ["Hmpf. Bien jugado.", "Suerte de principiante…", "Esta te la dejo."],
    grande: ["¡¿Cómo?!", "¡Mis chelines!", "¡Eso no lo vi venir!"],
    empate: ["Ni tú ni yo.", "Empate. ¿Otra?"],
    todo: ["¿Todo a la mesa?", "Vaya, vas en serio…", "Hmm. Apuesta fuerte."],
  };
  let calma = 0, libre = 0, ultima = "";

  /* ---------- el dibujo ---------- */
  function busto() {
    const s = svg("svg", { viewBox: "0 0 200 150", class: "crupier-busto", "aria-hidden": "true" });
    const poner = (padre, t, a) => { const n = svg(t, a); padre.appendChild(n); return n; };
    const p = (padre, d, clase) => poner(padre, "path", { d, class: clase });
    // kimono
    p(s, "M8 150 L22 112 Q36 92 70 86 L130 86 Q164 92 178 112 L192 150 Z", "cr-kimono");
    p(s, "M78 84 L114 150 H94 L68 90 Z", "cr-cuello");
    p(s, "M122 84 L86 150 H66 L132 90 Z", "cr-cuello encima");
    [[42, 124], [158, 124]].forEach(([x, y]) => { for (let i = 0; i < 5; i++) poner(s, "ellipse", { cx: x, cy: y - 5, rx: 3, ry: 4.8, class: "cr-oro", transform: "rotate(" + i * 72 + " " + x + " " + y + ")" }); });
    // cabeza: todo lo que se inclina al mirar
    const c = poner(s, "g", { class: "cr-cabeza" });
    p(c, "M62 56 Q58 14 100 11 Q142 14 138 56 L130 88 H70 Z", "cr-pelo");
    [["izq", "M68 42 L60 2 L92 20 Z", "M71 32 L67 12 L84 22 Z"], ["der", "M132 42 L140 2 L108 20 Z", "M129 32 L133 12 L116 22 Z"]].forEach(([lado, fuera, dentro]) => {
      const o = poner(c, "g", { class: "cr-oreja " + lado });
      p(o, fuera, "cr-mascara"); p(o, dentro, "cr-rojo");
    });
    p(c, "M65 39 Q77 18 100 18 Q123 18 135 39 Q138 63 117 76 Q107 90 100 91 Q93 90 83 76 Q62 63 65 39 Z", "cr-mascara");
    p(c, "M100 21 V34 M94 25 V33 M106 25 V33", "cr-pincel");
    p(c, "M68 62 L82 65 M71 69 L84 68 M132 62 L118 65 M129 69 L116 68", "cr-pincel bigotes");
    [["izq", 82, 1], ["der", 118, -1]].forEach(([lado, x, l]) => {
      const o = poner(c, "g", { class: "cr-ojo-caja " + lado });
      const abierto = poner(o, "g", { class: "ojo-abierto" });
      p(abierto, "M" + (x - 13) + " " + (51 - l * 1.5) + " Q" + x + " 37 " + (x + 13) + " " + (51 + l * 1.5) + " Q" + x + " 61 " + (x - 13) + " " + (51 - l * 1.5) + " Z", "cr-ojo");
      const iris = poner(abierto, "g", { class: "cr-iris" });
      poner(iris, "circle", { cx: x, cy: 50, r: 4.9, class: "cr-iris-color" });
      poner(iris, "circle", { cx: x, cy: 50, r: 2.3, class: "cr-pupila" });
      poner(iris, "circle", { cx: x - 1.8, cy: 48.2, r: 1.2, fill: "#fff" });
      p(o, "M" + (x - 12) + " 54 Q" + x + " 38 " + (x + 12) + " 54", "cr-ojo-feliz");
      p(o, "M" + (x - 13) + " 51 Q" + x + " 57 " + (x + 13) + " 51", "cr-ojo-guino");
      p(o, "M" + (x - l * 14) + " 42 Q" + x + " " + 33 + " " + (x + l * 12) + " 41", "cr-pincel ceja");
    });
    [76, 124].forEach((x) => poner(c, "ellipse", { cx: x, cy: 67, rx: 7.5, ry: 4.5, class: "cr-rubor" }));
    p(c, "M96 77 Q100 73 104 77 Q100 83 96 77 Z", "cr-ojo");
    p(c, "M100 82 V84 M92 84 Q96 88 100 84 Q104 88 108 84", "cr-boca normal");
    p(c, "M89 81 Q100 86 111 81 Q109 97 100 97 Q91 97 89 81 Z", "cr-boca-llena feliz"); p(c, "M94 92 Q100 88 106 92 Q104 97 100 97 Q96 97 94 92 Z", "cr-lengua");
    poner(c, "ellipse", { cx: 100, cy: 88, rx: 5, ry: 6.5, class: "cr-boca-llena asombro" });
    p(c, "M92 88 Q98 83 109 87", "cr-boca mueca");
    p(c, "M134 24 q8 10 0 16 q-8 -6 0 -16 Z", "cr-gota");
    return s;
  }

  const delCrupier = () => { const c = $("crupier"); return c && !c.hidden ? c.querySelector(".crupier-busto") : null; };

  /* ---------- la mirada ---------- */
  function mirar(x, y, cual) {                         // (x, y) de la pantalla
    const b = cual || delCrupier();
    if (!b || reducir) return;
    const r = b.getBoundingClientRect(), dx = x - (r.left + r.width / 2), dy = y - (r.top + r.height * 0.34);
    const lejos = Math.hypot(dx, dy) || 1, k = Math.min(1, lejos / 130);
    b.style.setProperty("--ox", ((dx / lejos) * 5.4 * k).toFixed(2) + "px");
    b.style.setProperty("--oy", ((dy / lejos) * 3.4 * k).toFixed(2) + "px");
    b.style.setProperty("--giro", ((dx / lejos) * 4 * k).toFixed(2) + "deg");
  }
  function mirarNodo(n) { if (n && n.isConnected) { const r = n.getBoundingClientRect(); mirar(r.left + r.width / 2, r.top + r.height / 2); } }

  function seguir(nodos, cada) {                       // mira una pieza tras otra (las cartas al caer, los dados…)
    nodos = [...nodos];
    libre = performance.now() + nodos.length * cada + 900;
    nodos.forEach((n, i) => setTimeout(() => mirarNodo(n), i * cada));
  }
  function seguirReparto() { setTimeout(() => seguir(document.querySelectorAll("#tablero .nueva"), 130), 30); }

  function seguirGiro(nodo, ms) {                      // da vueltas con la rueda y acaba mirando dónde paró
    const b = delCrupier();
    if (!b || reducir) return;
    const inicio = performance.now(), r = nodo.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    libre = inicio + ms + 700;
    const paso = (t) => {
      const k = (t - inicio) / ms;
      if (k >= 1 || !nodo.isConnected) return;
      const a = 34 * (1 - Math.pow(1 - k, 3));         // rápido al principio, lento al frenar
      mirar(cx + Math.cos(a) * r.width * 0.5, cy + Math.sin(a) * r.height * 0.5, b);
      requestAnimationFrame(paso);
    };
    requestAnimationFrame(paso);
  }


  /* ---------- los gestos ---------- */
  function animo(cual, estado, ms) {
    const b = cual || delCrupier();
    if (!b) return;
    ANIMOS.forEach((a) => b.classList.toggle("es-" + a, a === estado));
    clearTimeout(b.calma);
    if (ms) b.calma = setTimeout(() => ANIMOS.forEach((a) => b.classList.remove("es-" + a)), ms);
  }

  function decir(tipo, siempre) {
    const zona = $("crupier"), ahora = performance.now();
    if (!zona || zona.hidden || (!siempre && (ahora < calma || Math.random() > 0.62))) return;
    calma = ahora + 5000;
    const viejo = zona.querySelector(".crupier-globo");
    if (viejo) viejo.remove();
    const opciones = FRASES[tipo].filter((f) => f !== ultima);
    ultima = opciones[Math.floor(Math.random() * opciones.length)];
    const globo = el("div", "crupier-globo", ultima);
    globo.setAttribute("aria-hidden", "true");
    zona.appendChild(globo);
    setTimeout(() => globo.remove(), 2600);
  }

  function alTerminar(pago, apostado) {                // la llama efectoFinalPila() en app.js
    if (pago > apostado) {
      const grande = pago >= apostado * 5;
      animo(null, grande ? "asombro" : "mueca", grande ? 3600 : 2600);
      decir(grande ? "grande" : "gana", grande);
    } else if (pago === apostado) { animo(null, "guino", 1500); decir("empate"); }
    else { animo(null, "feliz", 2800); decir("pierde"); }
  }

  /* ---------- las caricias ---------- */
  const TRAMO_CORAZON = 42, TRAMO_CARICIA = 150;       // píxeles de cursor sobre el zorro
  const mimo = { x: 0, y: 0, encima: null, corazon: 0, caricia: 0, sinContar: 0, cuenta: 0 };

  function corazon(x, y) {
    if (reducir) return;
    const s = svg("svg", { viewBox: "0 0 24 24", class: "corazon" }), t = 0.6 + Math.random() * 0.75, dx = (Math.random() - 0.5) * 70, g = (Math.random() - 0.5) * 50;
    s.appendChild(svg("path", { d: "M12 21 C4 15 1.500 11 2.500 7 C3.500 2.500 9.500 2 12 6.500 C14.500 2 20.500 2.500 21.500 7 C22.500 11 20 15 12 21 Z" }));
    s.style.left = x + "px";
    s.style.top = y - 14 + "px";
    document.body.appendChild(s);
    s.animate([{ transform: "scale(.2)", opacity: 0 }, { transform: "translate(" + dx * 0.3 + "px, -26px) scale(" + t * 1.15 + ") rotate(" + g * 0.5 + "deg)", opacity: 1, offset: 0.25 },
      { transform: "translate(" + dx + "px, " + -(80 + Math.random() * 55) + "px) scale(" + t * 0.8 + ") rotate(" + g + "deg)", opacity: 0 }], { duration: 1100 + Math.random() * 500, easing: "ease-out" }).onfinish = () => s.remove();
  }

  function acariciar(ev) {
    const b = ev.target.closest && ev.target.closest(".crupier-busto");
    if (!b) { mimo.encima = null; return; }
    const paso = mimo.encima === b ? Math.min(80, Math.hypot(ev.clientX - mimo.x, ev.clientY - mimo.y)) : 0;
    if (mimo.encima !== b) mimo.corazon = TRAMO_CORAZON;                 // el primero sale en cuanto te mueves
    Object.assign(mimo, { encima: b, x: ev.clientX, y: ev.clientY });
    b.classList.add("mimado");
    clearTimeout(b.finMimo);
    b.finMimo = setTimeout(() => b.classList.remove("mimado"), 750);
    if (!paso) return;
    mimo.corazon += paso;
    mimo.caricia += paso;
    if (mimo.corazon >= TRAMO_CORAZON) { mimo.corazon = 0; corazon(ev.clientX, ev.clientY); }
    if (mimo.caricia < TRAMO_CARICIA) return;
    mimo.caricia = 0;
    mimo.sinContar++;
    if (!mimo.cuenta) mimo.cuenta = setTimeout(contarCaricias, 1500);    // en grupos, para no molestar al servidor
  }
  async function contarCaricias() {
    const cuantas = mimo.sinContar;
    mimo.sinContar = mimo.cuenta = 0;
    try { await api("/api/logros/caricias", "POST", { cuantas }); revisarLogros(true); } catch (e) { /* solo es un guiño */ }
  }

  function despertar() {                               // empieza a seguir el puntero cuando la página ya cargó
    document.addEventListener("pointermove", (ev) => { if (performance.now() > libre) mirar(ev.clientX, ev.clientY); }, { passive: true });
    document.addEventListener("pointermove", acariciar, { passive: true });
  }

  return { despertar, busto, mirar, mirarNodo, seguir, seguirReparto, seguirGiro, animo, decir, alTerminar };
})();
