"use strict";
/*
  Las piezas del panel superior. Cada una tiene su forma y se llena de color según avanza:
  una medalla con su aro de experiencia, una llama, un cofre, un termómetro y el marcador del bote.
*/
const Piezas = (() => {
  // dos copias del mismo dibujo: la de abajo apagada y la de arriba en color, recortada hasta donde vas
  function llenable(clase, dibujar, parte) {
    const p = el("span", "hp-pieza " + clase);
    p.setAttribute("aria-hidden", "true");
    p.style.setProperty("--p", Math.max(0, Math.min(1, parte)).toFixed(3));
    [["apagada"], ["color"]].forEach(([c]) => { const s = dibujar(); s.classList.add(c); p.appendChild(s); });
    return p;
  }
  const camino = (s, d, fill, mas) => s.appendChild(svg("path", Object.assign({ d, fill }, mas)));

  function medalla(nivel, parte) {
    const aro = el("span", "hp-anillo"), m = el("span", "rc-medalla", String(nivel));
    aro.style.setProperty("--p", (parte * 100).toFixed(1) + "%");
    aro.appendChild(m);
    return aro;
  }
  function llama(racha) {
    const p = llenable("hp-llama" + (racha >= 3 ? " viva" : ""), () => {
      const s = svg("svg", { viewBox: "0 0 48 60" });
      camino(s, "M25 1 C29 13 45 20 45 38 C45 51 36 59 24 59 C12 59 3 51 3 39 C3 28 10 23 14 14 C16 21 18 24 21 25 C18 15 20 6 25 1 Z", "#e8432a", { stroke: "#ffd08a", "stroke-width": 1.5 });
      camino(s, "M26 20 C28 29 38 32 38 43 C38 51 32 56 24 56 C16 56 10 51 10 43 C10 36 15 33 17 27 C19 32 21 34 23 34 C22 28 23 24 26 20 Z", "#ff9d2e");
      camino(s, "M24 37 C26 42 31 43 31 49 C31 54 28 56 24 56 C20 56 17 54 17 49 C17 45 21 43 24 37 Z", "#fff0a8");
      return s;
    }, racha ? 0.16 + Math.min(racha, 5) * 0.168 : 0);
    if (racha) p.appendChild(el("b", null, String(racha)));
    return p;
  }
  function cofre(parte, lleno) {
    return llenable("hp-cofre" + (lleno ? " lleno" : ""), () => {
      const s = svg("svg", { viewBox: "0 0 66 56" }), filo = { stroke: "#f5dfa3", "stroke-width": 2, "stroke-linejoin": "round" };
      if (lleno) { camino(s, "M9 27 H57 L51 15 H15 Z", "#fff3b8"); [[20, 20], [30, 16], [41, 18], [48, 22], [26, 23], [37, 23]].forEach(([cx, cy]) => s.appendChild(svg("circle", { cx, cy, r: 5, fill: "#ffcf4d", stroke: "#a8701c", "stroke-width": 1.2 }))); }
      const tapa = svg("g", { class: "tapa" });
      tapa.appendChild(svg("path", Object.assign({ d: "M5 26 V21 C5 9 14 4 24 4 H42 C52 4 61 9 61 21 V26 Z", fill: "#b3263f" }, filo)));
      tapa.appendChild(svg("path", { d: "M17 6 V26 M49 6 V26", stroke: "#dcb55c", "stroke-width": 4 }));
      s.appendChild(tapa);
      camino(s, "M5 26 H61 V50 C61 52 60 53 58 53 H8 C6 53 5 52 5 50 Z", "#8a1830", filo);
      camino(s, "M17 27 V52 M49 27 V52", "none", { stroke: "#dcb55c", "stroke-width": 4 });
      s.appendChild(svg("rect", { x: 26, y: 21, width: 14, height: 16, rx: 3, fill: "#f5dfa3", stroke: "#7a4f12", "stroke-width": 1.5 }));
      s.appendChild(svg("circle", { cx: 33, cy: 28, r: 2.400, fill: "#4a2c05" }));
      camino(s, "M32 28 h2 l1 6 h-4 Z", "#4a2c05");
      return s;
    }, lleno ? 1 : parte);
  }
  function termometro(parte, hierve) {
    const t = el("span", "hp-pieza hp-termo" + (hierve ? " hierve" : "")), sello = el("span", "hp-bulbo", "熱"), tubo = el("span", "hp-tubo");
    t.setAttribute("aria-hidden", "true");
    t.style.setProperty("--p", parte.toFixed(3));
    sello.lang = "ja";
    tubo.append(el("i", "mercurio"), ...[0, 1, 2].map((i) => { const b = el("i", "burbuja"); b.style.setProperty("--i", String(i)); return b; }));
    t.append(tubo, sello);
    return t;
  }
  function marcador(n) {                               // las cifras del bote, cada una en su tablilla
    const m = el("span", "hp-marcador rc-bote-cifra");
    m.setAttribute("role", "img");
    m.setAttribute("aria-label", n.toLocaleString("es", MILES));
    [...n.toLocaleString("es", MILES)].forEach((c) => m.appendChild(el("i", /\d/.test(c) ? "" : "sep", c)));
    return m;
  }
  return { medalla, llama, cofre, termometro, marcador };
})();
