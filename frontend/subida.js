"use strict";
/*
  La pantalla de subida de nivel. El aro se llena, el número viejo estalla y cae el nuevo, y de una cuerda
  se descuelgan las mejoras como tablillas ema. Se va sola, pero también al pulsar el botón, tocar en cualquier parte o con Escape.
  Lo que hay detrás sigue vivo: un clic en un hueco la cierra Y llega al juego (no estorba si hay que cobrar el cohete).
    PantallaNivel.mostrar({ nivel, rango, tablillas: [[icono, que, cuanto]], proximo, alCerrar })
*/
const PantallaNivel = (() => {
  const DURA = 9000;
  const DIBUJOS = {
    premio: "M12 3 C17 3 20 7 20 12 C20 17 17 21 12 21 C7 21 4 17 4 12 C4 7 7 3 12 3 M12 7 V17 M9 9.500 H15 M9 14.500 H15",
    ganancias: "M4 18 L10 11 L14 14 L20 5 M14.500 5 H20 V10.500",
    apuesta: "M4 8 C4 5 20 5 20 8 C20 11 4 11 4 8 V12 C4 15 20 15 20 12 V8 M4 12 V16 C4 19 20 19 20 16 V12",
    mesa: "M4 9 L12 4 L20 9 L12 14 Z M4 13 L12 18 L20 13",
    calle: "M3 7 C8 9 16 9 21 7 M6 8.500 V20 M18 8.500 V20 M5 12.500 H19",
    reto: "M5 4 L9 9 H15 L19 4 L20 13 L12 21 L4 13 Z M9 13 L10.500 14 M15 13 L13.500 14",
  };

  function aro(nivel) {
    const caja = el("div", "sn-medalla"), s = svg("svg", { viewBox: "0 0 200 200", "aria-hidden": "true" });
    s.append(svg("circle", { cx: 100, cy: 100, r: 90, class: "via" }), svg("circle", { cx: 100, cy: 100, r: 90, class: "lleno", pathLength: 1, transform: "rotate(-90 100 100)" }));
    for (let i = 0; i < 24; i++) s.appendChild(svg("path", { d: "M100 24 v7", class: "marca", transform: "rotate(" + i * 15 + " 100 100)" }));
    caja.append(s, el("i", "sn-onda"), el("i", "sn-onda dos"), el("span", "vieja", String(nivel - 1)), el("span", "nueva", String(nivel)));
    return caja;
  }

  function mostrar(op) {
    const capa = el("div", "sn-capa rc-subida"), panel = el("div", "sn-panel"), medalla = aro(op.nivel);
    capa.setAttribute("role", "status");
    const cuerda = el("ul", "sn-cuerda");
    op.tablillas.forEach(([icono, que, cuanto], i) => {
      const li = el("li"), s = svg("svg", { viewBox: "0 0 24 24", "aria-hidden": "true" });
      li.style.setProperty("--i", String(i));
      s.appendChild(svg("path", { d: DIBUJOS[icono] }));
      li.append(s, el("span", null, que), el("strong", null, cuanto));
      cuerda.appendChild(li);
    });
    const seguir = el("button", "sn-seguir", "Seguir jugando"), tiempo = el("i", "sn-tiempo");
    seguir.type = "button";
    seguir.appendChild(tiempo);
    panel.append(medalla, el("h2", "sn-titulo", "¡Nivel " + op.nivel + "!"), el("p", "sn-rango", op.rango), cuerda, seguir,
      el("p", "sn-proximo", op.proximo));
    capa.append(el("i", "sn-velo"), el("i", "sn-rayos"), panel);
    document.body.appendChild(capa);
    sonar("nivel");

    let cerrada = false, queda = DURA, desde = performance.now(), reloj = 0;
    const cerrar = () => {
      if (cerrada) return;
      cerrada = true;
      clearTimeout(reloj);
      document.removeEventListener("keydown", tecla);
      document.removeEventListener("pointerdown", fuera, true);
      capa.classList.add("fuera");
      setTimeout(() => { capa.remove(); op.alCerrar(); }, 300);
    };
    const tecla = (e) => { if (e.key === "Escape") cerrar(); };
    const fuera = (e) => { if (!seguir.contains(e.target)) cerrar(); };
    document.addEventListener("keydown", tecla);
    setTimeout(() => { if (!cerrada) document.addEventListener("pointerdown", fuera, true); }, 300);   // que no la cierre el mismo clic con el que jugaste
    seguir.addEventListener("click", cerrar);

    // con el cursor encima el reloj espera: así da tiempo a leer
    const andar = () => { desde = performance.now(); reloj = setTimeout(cerrar, queda); tiempo.style.animationPlayState = "running"; };
    const parar = () => { clearTimeout(reloj); queda = Math.max(1200, queda - (performance.now() - desde)); tiempo.style.animationPlayState = "paused"; };
    tiempo.style.animationDuration = DURA + "ms";
    panel.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse" && !cerrada) parar(); });
    panel.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse" && !cerrada) andar(); });
    andar();

    if (reducir) return;
    const chispas = chispear(capa, { tope: 700, escala: 1 }), oro = [255, 205, 110];
    setTimeout(() => {                                       // el número nuevo golpea
      if (cerrada) return;
      const r = medalla.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
      sonar("explosion");
      chispas.soltar(130, (i) => { const a = (i / 130) * 6.283, q = entre(0.45, 1) * 560; return { x: x + Math.cos(a) * r.width * 0.4, y: y + Math.sin(a) * r.width * 0.4, vx: Math.cos(a) * q, vy: Math.sin(a) * q, g: 110, roce: 0.955, vida: entre(0.6, 1.5), r: entre(3, 8), color: i % 4 ? oro : [255, 130, 150], tipo: "luz", titila: i % 3 === 0 }; });
      const tonos = ["#f0a0b4", "#fff3c9", "#dcb55c", "#e8485f"];
      chispas.soltar(70, (i) => ({ x, y, vx: entre(-420, 420), vy: entre(-620, -160), g: 420, roce: 0.985, vida: entre(1.6, 3), r: entre(4, 8), vg: entre(-7, 7), giro: entre(0, 6), tono: tonos[i % 4], tipo: "viruta" }));
      panel.animate([0, 8, -6, 4, 0].map((q) => ({ transform: "translateY(" + q + "px)" })), { duration: 320 });
    }, 1050);
    for (let i = 0; i < 4; i++) fuegoArtificial(chispas, (i % 2 ? 0.86 : 0.14) * innerWidth, entre(0.16, 0.4) * innerHeight, innerHeight, i % 2 ? [255, 130, 150] : oro, { espera: 1.2 + i * 0.45, n: 60 });
  }

  return { mostrar };
})();
