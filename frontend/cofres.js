"use strict";
/*
  La apertura de un cofre. Cae cerrado y siempre parece un R: en cada sacudida puede ascender a SR y a SSR,
  cambia de material y al final salta la tapa. El rango y el premio los decidió el servidor (Cofres.java).
    SalaCofre.abrir({ pedir, piedad, rangos, alTerminar })
  Usa chispear, crearVolteo y medidoresPiedad. La capa lleva id "rc-ventana": Recompensas.cerrarVentana la quita.
*/
const SalaCofre = (() => {
  const RANGOS = ["R", "SR", "SSR"];
  const NOMBRES = { R: "Cofre común", SR: "Cofre épico", SSR: "Cofre especial" };
  const LUZ = { R: [143, 180, 255], SR: [185, 138, 255], SSR: [255, 205, 100] };
  let serie = 0;

  /* ---------- el dibujo: cuerpo, tapa cerrada y tapa abierta ---------- */
  // Los colores salen de variables CSS (--m1, --m2, --h1, --h2) para que el mismo cofre cambie de material
  function lamina(alto, clase, dibujar) {
    const s = svg("svg", { viewBox: "0 0 300 " + alto, class: clase, "aria-hidden": "true" }), id = "cf" + ++serie, defs = svg("defs", {});
    [["m", "--m1", "--m2"], ["h", "--h1", "--h2"]].forEach(([n, a, b]) => {
      const g = svg("linearGradient", { id: id + n, x1: 0, y1: 0, x2: 0, y2: 1 });
      [a, b].forEach((v, i) => { const p = svg("stop", { offset: i }); p.style.stopColor = "var(" + v + ")"; g.appendChild(p); });
      defs.appendChild(g);
    });
    s.appendChild(defs);
    const pon = (d, fill, mas) => s.appendChild(svg("path", Object.assign({ d, fill: fill === "m" || fill === "h" ? "url(#" + id + fill + ")" : fill }, mas || {})));
    dibujar(pon, s);
    return s;
  }
  const remaches = (s, puntos) => puntos.forEach(([cx, cy]) => s.appendChild(svg("circle", { cx, cy, r: 4, class: "cf-remache" })));

  function cuerpo() {
    return lamina(150, "cf-cuerpo", (pon, s) => {
      pon("M14 128 h34 v20 h-40 z M286 128 h-34 v20 h40 z", "h");
      pon("M10 4 H290 L282 136 H18 Z", "m", { class: "cf-filo" });
      pon("M14 44 H286 M16 88 H284", "none", { class: "cf-veta" });
      pon("M110 66 a40 40 0 0 1 80 0 M70 110 a40 40 0 0 1 80 0 M150 110 a40 40 0 0 1 80 0", "none", { class: "cf-olas de-sr" });
      pon("M10 4 H290 L289 22 H11 Z M18 136 L17 120 H283 L282 136 Z", "h");
      pon("M44 4 H74 L76 136 H50 Z M256 4 H226 L224 136 H250 Z", "h", { class: "cf-filo fino" });
      remaches(s, [[59, 34], [61, 70], [63, 106], [241, 34], [239, 70], [237, 106]]);
      pon("M96 32 H204 V112 H96 Z", "none", { class: "cf-marco de-ssr" });
    });
  }
  function tapa() {
    return lamina(112, "cf-tapa-dibujo", (pon, s) => {
      pon("M6 108 V74 C6 30 50 10 100 10 H200 C250 10 294 30 294 74 V108 Z", "m", { class: "cf-filo" });
      pon("M8 66 H292 M26 38 H274", "none", { class: "cf-veta" });
      pon("M40 108 V26 L72 14 V108 Z M260 108 V26 L228 14 V108 Z M6 92 H294 V108 H6 Z", "h", { class: "cf-filo fino" });
      remaches(s, [[56, 44], [56, 74], [244, 44], [244, 74]]);
      const flor = svg("g", { class: "cf-flor de-ssr" });                         // el crisantemo de la casa
      for (let i = 0; i < 12; i++) flor.appendChild(svg("ellipse", { cx: 150, cy: 32, rx: 5.5, ry: 14, transform: "rotate(" + i * 30 + " 150 50)" }));
      flor.appendChild(svg("circle", { cx: 150, cy: 50, r: 8 }));
      s.appendChild(flor);
      pon("M132 50 a18 18 0 1 0 30 -13 a22 22 0 0 1 -30 13 z", "h", { class: "de-sr solo" });   // luna de plata
    });
  }
  function dentro() {                                                             // la tapa vista por debajo
    return lamina(120, "cf-dentro-dibujo", (pon) => {
      pon("M6 120 V40 C6 14 40 4 100 4 H200 C260 4 294 14 294 40 V120 Z", "h", { class: "cf-filo" });
      pon("M24 120 V46 C24 28 50 20 104 20 H196 C250 20 276 28 276 46 V120 Z", "#2a0d18");
      pon("M24 120 V46 C24 28 50 20 104 20 H196 C250 20 276 28 276 46 V120 Z", "none", { class: "cf-forro" });
    });
  }
  function cierre() {
    const s = svg("svg", { viewBox: "0 0 60 70", class: "cf-cierre", "aria-hidden": "true" });
    s.append(svg("path", { d: "M8 6 H52 V44 C52 58 40 64 30 68 C20 64 8 58 8 44 Z" }), svg("circle", { cx: 30, cy: 28, r: 7.5, class: "ojo" }), svg("path", { d: "M27 30 h6 l3 20 h-12 z", class: "ojo" }));
    return s;
  }

  function armar() {
    const c = el("div", "cf r");
    const atras = el("div", "cf-dentro"), cerrada = el("div", "cf-tapa");
    atras.appendChild(dentro());
    cerrada.append(tapa(), cierre());
    c.append(el("i", "cf-suelo"), el("i", "cf-aura"), atras, el("i", "cf-haz"), el("i", "cf-oro"), cuerpo(), cerrada);
    return c;
  }

  /* ---------- la ceremonia ---------- */
  function abrir(op) {
    const capa = el("div", "cf-sala r");
    capa.id = "rc-ventana";
    capa.setAttribute("role", "dialog");
    capa.setAttribute("aria-modal", "true");
    capa.setAttribute("aria-label", "Cofre de recompensa");
    const fondo = el("div", "cf-fondo"), titulo = el("h2", "cf-titulo", "Cofre de recompensa"), escena = el("div", "cf-escena"), pie = el("div", "cf-pie"), saltar = el("button", "secundario cf-saltar", "Saltar");
    fondo.append(el("i", "cf-rayos"), el("i", "cf-destello"));
    saltar.type = "button";
    const botin = el("div", "rc-botin"), cofre = armar();
    botin.setAttribute("role", "status");
    escena.append(botin, cofre);
    capa.append(fondo, titulo, escena, pie, saltar);

    // saltar: un botón, un toque en la sala o Escape. Cuando ya terminó, Escape cierra.
    let saltado = reducir, listo = false, avisar;
    const salto = new Promise((ok) => { avisar = ok; });
    const correr = () => { saltado = true; avisar(); };
    const espera = (ms) => (saltado ? Promise.resolve() : Promise.race([pausa(ms), salto]));
    saltar.addEventListener("click", correr);
    capa.addEventListener("click", (e) => { if (!listo && !e.target.closest("button")) correr(); });
    capa.teclas = (e) => { if (e.key === "Escape") { if (listo) op.cerrar(); else correr(); } };
    document.addEventListener("keydown", capa.teclas);
    document.body.appendChild(capa);
    saltar.focus();

    const chispas = chispear(capa, { tope: 900, escala: 1 });
    const centro = () => { const r = cofre.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height * 0.42, r.width]; };
    const estallido = (n, color, fuerza) => {
      const [x, y] = centro();
      chispas.soltar(n, () => { const a = entre(0, 6.283), q = entre(0.2, 1) * fuerza; return { x, y, vx: Math.cos(a) * q, vy: Math.sin(a) * q, g: 130, roce: 0.96, vida: entre(0.5, 1.3), r: entre(3, 8), color, tipo: "luz", titila: Math.random() < 0.4 }; });
    };
    const mover = (marcos, ms) => { if (!saltado) cofre.animate(marcos, { duration: ms, easing: "ease-in-out" }); };
    const sacudir = (fuerza) => {
      sonar("latido");
      mover([0, -1, 1.2, -1.4, 1.4, -1, 0.6, 0].map((q) => ({ transform: "rotate(" + q * fuerza + "deg) translateY(" + -Math.abs(q) * fuerza * 1.6 + "px)" })), 480);
      const [x, y, w] = centro();
      chispas.soltar(saltado ? 0 : 8 * fuerza, () => ({ x: x + entre(-0.4, 0.4) * w, y: y + w * 0.02, vx: entre(-40, 40), vy: entre(-170, -60), g: 120, roce: 0.98, vida: entre(0.4, 0.9), r: entre(2, 5), color: LUZ[rangoVisto], tipo: "luz" }));
    };
    let rangoVisto = "R";
    const vestir = (rango) => {
      rangoVisto = rango;
      cofre.classList.remove("r", "sr", "ssr");
      capa.classList.remove("r", "sr", "ssr");
      cofre.classList.add(rango.toLowerCase());
      capa.classList.add(rango.toLowerCase());
    };
    const ascender = async (rango) => {                     // se carga, todo se vuelve blanco y sale con otro material
      cofre.classList.add("cargando");
      sonar("invocar");
      await espera(rango === "SSR" ? 900 : 620);
      cofre.classList.remove("cargando");
      vestir(rango);
      if (saltado) return;
      fondo.classList.remove("golpe");
      void fondo.offsetWidth;
      fondo.classList.add("golpe");
      sonar(rango === "SSR" ? "explosion" : "florecer");
      mover([{ transform: "scale(1.34)", filter: "brightness(4)" }, { transform: "scale(.94)", filter: "brightness(1.5)", offset: 0.55 }, { transform: "none", filter: "none" }], 620);
      estallido(rango === "SSR" ? 190 : 100, LUZ[rango], rango === "SSR" ? 760 : 520);
      const aviso = el("span", "cf-asciende", "¡Asciende a " + rango + "!");
      escena.appendChild(aviso);
      setTimeout(() => aviso.remove(), 1000);
      await espera(820);
    };
    const saltanMonedas = (n) => {                          // salen de la boca del cofre y caen por delante
      if (reducir) return;
      const [x, y, w] = centro();
      for (let i = 0; i < n; i++) {
        const m = el("i", "koban cf-moneda"), dx = entre(-1, 1) * Math.min(innerWidth * 0.46, 520), alto = entre(0.25, 0.75) * y, g = entre(-500, 500);
        m.style.left = x + entre(-0.3, 0.3) * w - 10 + "px";
        m.style.top = y - 16 + "px";
        capa.appendChild(m);
        m.animate([{ transform: "scale(.4)", easing: "cubic-bezier(.1, .7, .4, 1)" }, { transform: "translate(" + dx * 0.55 + "px, " + -alto + "px) rotate(" + g / 2 + "deg) rotateY(540deg)", offset: 0.42, easing: "cubic-bezier(.6, 0, .9, .5)" },
          { transform: "translate(" + dx + "px, " + (innerHeight - y + 60) + "px) rotate(" + g + "deg) rotateY(1260deg)" }], { duration: entre(1300, 2100), delay: i * 16, fill: "both" }).onfinish = () => m.remove();
      }
    };

    (async () => {
      const pedido = op.pedir();
      pedido.catch(() => {});                                // el error se trata abajo, cuando se espera
      if (!saltado) {
        cofre.classList.add("cae");
        await espera(430);
        sonar("parada");
        if (!saltado) {
          escena.animate([0, 9, -6, 3, 0].map((q) => ({ transform: "translateY(" + q + "px)" })), { duration: 320 });
          const [x, , w] = centro(), suelo = cofre.getBoundingClientRect().bottom - 8;
          chispas.soltar(26, () => ({ x: x + entre(-0.5, 0.5) * w, y: suelo, vx: entre(-190, 190), vy: entre(-50, -8), roce: 0.94, vida: entre(0.5, 1), r: entre(7, 16), opaco: 0.16, color: [220, 200, 230], tipo: "humo" }));
        }
        await espera(380);
      }
      const premio = await pedido, tope = RANGOS.indexOf(premio.rango);
      for (let paso = 0; paso <= tope; paso++) {
        sacudir(2 + paso);
        await espera(560);
        sacudir(3 + paso);
        await espera(560);
        if (paso < tope) await ascender(RANGOS[paso + 1]);
        else if (premio.rango === "R" && !saltado && Math.random() < 0.35) {   // amago: brilla de morado, pero se apaga
          cofre.classList.add("cargando", "amago");
          sonar("tension");
          await espera(760);
          cofre.classList.remove("cargando", "amago");
          await espera(220);
        }
      }
      if (!capa.isConnected) return;
      vestir(premio.rango);

      // salta la tapa
      cofre.classList.add("abierto");
      capa.classList.add("abierta");
      sonar("cofre");
      if (premio.rango === "SSR") sonar("luz");
      titulo.replaceChildren(el("span", "cf-rango " + premio.rango.toLowerCase(), premio.rango), document.createTextNode(NOMBRES[premio.rango]));
      if (!saltado) {
        estallido([50, 110, 210][tope], LUZ[premio.rango], [380, 560, 800][tope]);
        if (premio.rango === "SSR") {
          fondo.classList.remove("golpe");
          void fondo.offsetWidth;
          fondo.classList.add("golpe");
          for (let i = 0; i < 6; i++) fuegoArtificial(chispas, (i % 2 ? entre(0.66, 0.94) : entre(0.06, 0.34)) * innerWidth, entre(0.12, 0.4) * innerHeight, innerHeight, i % 3 ? LUZ.SSR : [255, 110, 130], { espera: 0.5 + i * 0.35, sonido: i % 2 === 0 });
        }
      }
      saltanMonedas(saltado ? 10 : [16, 34, 80][tope]);
      await espera(420);

      // lo que había dentro: primero los chelines, luego la carta
      const cifra = el("strong", "rc-cifra", "+" + premio.monto.toLocaleString("es", MILES)), dinero = el("div", "cf-dinero");
      dinero.append(cifra, el("span", null, unidad(premio.monto)));
      botin.appendChild(dinero);
      sonar("ganar", { intensidad: tope + 1 });
      if (!saltado) {
        const dura = [450, 800, 1400][tope], inicio = performance.now();
        const contar = (t) => {
          const k = saltado ? 1 : Math.min(1, Math.max(0, (t - inicio) / dura));
          cifra.textContent = "+" + Math.round(premio.monto * (1 - Math.pow(1 - k, 3))).toLocaleString("es", MILES);
          if (k < 1 && capa.isConnected) requestAnimationFrame(contar);
        };
        requestAnimationFrame(contar);
        await espera(dura + 150);
      }
      if (premio.carta) {
        const pieza = crearVolteo(premio.carta, 0, { chispas, lienzo: capa, espera, saltado: () => saltado });
        pieza.b.classList.add("del-cofre");
        pieza.b.tabIndex = -1;
        botin.appendChild(pieza.b);
        sonar("lanzarcana");
        await espera(820);
        await pieza.voltear();
      }
      if (!capa.isConnected) return;

      listo = true;
      saltar.remove();
      await op.alTerminar();
      if (!capa.isConnected) return;
      const ahora = op.estado(), medidas = el("div", "gacha-piedad");
      medidas.append(...medidoresPiedad(ahora.piedadCofres, "Cofre"));
      const r = ahora.rangosCofre, botones = el("div", "cf-botones"), cerrar = el("button", "secundario rc-cerrar", "Cerrar");
      cerrar.type = "button";
      cerrar.addEventListener("click", op.cerrar);
      botones.appendChild(cerrar);
      if (ahora.cofres) {
        const otro = el("button", "cf-otro", ahora.cofres > 1 ? "Abrir otro (quedan " + ahora.cofres + ")" : "Abrir el último");
        otro.type = "button";
        otro.addEventListener("click", op.otro);
        botones.appendChild(otro);
      }
      pie.append(botones, medidas, el("p", "cf-reglas", "Cada cofre: R " + r.R + " %, SR " + r.SR + " %, SSR " + r.SSR + " %. Los SSR siempre traen una carta SR o mejor."));
      botones.lastChild.focus();
    })().catch((e) => { mostrarError(e.message); if (capa.isConnected) op.cerrar(); });
  }

  return { abrir };
})();
