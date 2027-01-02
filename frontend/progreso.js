"use strict";
/*
  El árbol de mejoras, las maestrías de cada mesa y los festivales.
    GET /api/mejoras · POST /api/mejoras/comprar · GET /api/maestrias · el festival viene en /api/recompensas
  Los precios y efectos se deciden en el servidor (MejorasService, MaestriasService, FestivalService).
*/
const Progreso = (() => {
  const RAMAS = {                                  // de izquierda a derecha
    fiebre: { nombre: "Fiebre", petalo: "#ff8a5c", centro: "#c4203b" },
    suerte: { nombre: "Suerte", petalo: "#f7bccb", centro: "#c96f8a" },
    riesgo: { nombre: "Riesgo", petalo: "#c3a2ee", centro: "#56298a" },
    oficio: { nombre: "Oficio", petalo: "#a9d8a0", centro: "#2f6a4c" },
  };
  const RANGOS = { Aprendiz: "aprendiz", Bronce: "bronce", Plata: "plata", Oro: "oro", Maestro: "maestro" };
  let arbol = null, elegida = "fiebre_tiempo", maestrias = null, festival = null, finFestival = 0, reloj = null, aviso = 0;

  const num = (n) => n.toLocaleString("es", MILES);
  const veces = (c) => "×" + (c / 100).toLocaleString("es", { maximumFractionDigits: 2 });
  const nombreMesa = (id) => ((sesion.juegos || []).find((j) => j.id === id) || {}).nombre || id;

  /* ================= Árbol de mejoras ================= */
  async function abrirMejoras() {
    try { arbol = await api("/api/mejoras"); } catch (e) { return mostrarError(e.message); }
    irA("mejoras");
    const actual = arbol.mejoras.find((m) => m.id === elegida);
    if (!actual.siguiente) elegida = (arbol.mejoras.find((m) => m.abierta && m.siguiente) || actual).id;
    if (!$("arbol-lienzo")) construirArbol();
    ponerSaldo(arbol.saldo);
    pintarArbol();
    if (innerWidth <= 900) $("arbol-detalle").parentNode.scrollIntoView({ block: "end" });   // en el teléfono, las primeras flores están abajo
  }

  function construirArbol() {
    const sala = $("mejoras");
    const cabecera = el("div", "pg-cabecera");
    const cuenta = el("p");
    cuenta.id = "arbol-cuenta";
    cabecera.append(el("h2", null, "Árbol de mejoras"), cuenta);
    const escena = el("div", "arbol");
    escena.id = "arbol";
    const lienzo = svg("svg", { id: "arbol-lienzo", "aria-hidden": "true" });
    escena.appendChild(lienzo);
    arbol.mejoras.forEach((m) => {
      const b = el("button", "flor");
      b.type = "button";
      b.dataset.id = m.id;
      const dibujo = svg("svg", { viewBox: "-50 -50 100 100", class: "flor-dibujo", "aria-hidden": "true" });
      b.append(dibujo, el("span", "flor-nivel"), el("span", "flor-nombre", m.nombre));
      b.style.setProperty("--petalo", RAMAS[m.rama].petalo);
      b.style.setProperty("--centro", RAMAS[m.rama].centro);
      b.addEventListener("click", () => { elegida = m.id; sonar("tic"); pintarArbol(); });
      escena.appendChild(b);
    });
    Object.entries(RAMAS).forEach(([id, r]) => {
      const t = el("span", "arbol-rama", r.nombre);
      t.dataset.rama = id;
      t.style.color = r.petalo;
      escena.appendChild(t);
    });
    const detalle = el("aside", "arbol-detalle");
    detalle.id = "arbol-detalle";
    detalle.setAttribute("aria-live", "polite");
    const marco = el("div", "arbol-marco");
    marco.append(escena, detalle);
    sala.append(cabecera, marco);
    new ResizeObserver(() => { if (escena.clientWidth) { colocar(); } }).observe(escena);
  }

  // Dónde va cada flor: cuatro ramas que se abren desde el tronco
  function punto(m, W, H) {
    const ancho = W >= 640, col = Object.keys(RAMAS).indexOf(m.rama), fuera = col === 0 || col === 3;
    const x0 = [0.125, 0.375, 0.625, 0.875][col] * W;
    const abre = ancho ? [0.84, 0.94, 1, 0.97][m.piso - 1] : 1;
    const abajo = ancho ? 158 : 150, arriba = ancho ? 104 : 86, paso = (H - abajo - arriba) / 3;
    return { x: W / 2 + (x0 - W / 2) * abre, y: H - abajo - (m.piso - 1) * paso + (fuera ? 10 : -12) };
  }

  function colocar() {
    const escena = $("arbol"), W = escena.clientWidth, H = escena.clientHeight, s = $("arbol-lienzo");
    s.setAttribute("viewBox", "0 0 " + W + " " + H);
    s.replaceChildren();
    const add = (t, a) => s.appendChild(svg(t, a));
    // la noche: luna, colinas y nubes como en las cartas
    const luna = Math.min(W * 0.46, H * 0.4);
    add("circle", { cx: W * 0.5, cy: H * 0.46, r: luna * 1.13, fill: "#f3d9a0", opacity: 0.14 });
    add("circle", { cx: W * 0.5, cy: H * 0.46, r: luna, fill: "#f1cf8f" });
    add("circle", { cx: W * 0.485, cy: H * 0.447, r: luna * 0.93, fill: "#f8e2b4" });
    [[0.02, 0.17, 0.3], [0.7, 0.09, 0.32], [0.64, 0.72, 0.4], [-0.06, 0.62, 0.3]].forEach(([x, y, l]) => {      // nubes de papel
      const a = W * l, b = 9;
      add("path", { d: "M" + W * x + " " + H * y + " h" + a + " a" + b + " " + b + " 0 0 1 0 " + 2 * b + " h" + -a * 0.55 + " a" + b + " " + b + " 0 0 0 0 " + 2 * b + " h" + a * 0.3 + " a" + b + " " + b + " 0 0 1 0 " + 2 * b + " h" + -a * 0.62 + " a" + b * 3 + " " + b * 3 + " 0 0 1 " + -a * 0.13 + " " + -6 * b + " Z", fill: "#7a4a9e", opacity: 0.42 });
    });
    add("path", { d: "M0 " + (H - 62) + " C" + W * 0.25 + " " + (H - 112) + " " + W * 0.6 + " " + (H - 34) + " " + W + " " + (H - 84) + " V" + H + " H0 Z", fill: "#4a1238" });
    add("path", { d: "M0 " + (H - 30) + " C" + W * 0.3 + " " + (H - 72) + " " + W * 0.66 + " " + (H - 12) + " " + W + " " + (H - 44) + " V" + H + " H0 Z", fill: "#1c1524" });

    const base = { x: W / 2, y: H - 22 }, ramas = [];
    Object.keys(RAMAS).forEach((rama) => {
      let antes = null;
      arbol.mejoras.filter((m) => m.rama === rama).sort((a, b) => a.piso - b.piso).forEach((m) => {
        const q = punto(m, W, H);
        let d, puntos;
        if (!antes) {
          const c1 = { x: base.x, y: base.y - 84 }, c2 = { x: q.x + (base.x - q.x) * 0.15, y: q.y + 62 };
          d = "M" + base.x + " " + base.y + " C" + c1.x + " " + c1.y + " " + c2.x + " " + c2.y + " " + q.x + " " + q.y;
          puntos = (t) => cubica(base, c1, c2, q, t);
        } else {
          const lado = (m.piso % 2 ? 1 : -1) * (q.x < W / 2 ? 1 : -1) * Math.min(20, W * 0.025);
          const c1 = { x: antes.x + lado, y: antes.y - 40 }, c2 = { x: q.x - lado, y: q.y + 44 }, a = antes;
          d = "M" + a.x + " " + a.y + " C" + c1.x + " " + c1.y + " " + c2.x + " " + c2.y + " " + q.x + " " + q.y;
          puntos = (t) => cubica(a, c1, c2, q, t);
        }
        ramas.push({ d, grosor: (W < 640 ? [15, 10, 7, 5] : [25, 16, 11, 7])[m.piso - 1], m, puntos });
        antes = q;
      });
    });
    const tronco = W < 640 ? 34 : 54;
    // ramitas sueltas a los lados: sin ellas parecería un esquema
    const ramitas = ramas.flatMap((r, i) => [0.3, 0.68].map((t, k) => {
      const a = r.puntos(t), l = ((i + k) % 2 ? 1 : -1), largo = (W < 640 ? 17 : 34) * (k ? 0.8 : 1);
      return { d: "M" + a.x + " " + a.y + " q" + l * largo * 0.5 + " " + -largo * 0.15 + " " + l * largo + " " + -largo * 0.75 + (k ? "" : " m" + -l * largo * 0.42 + " " + largo * 0.42 + " q" + l * largo * 0.35 + " 2 " + l * largo * 0.62 + " " + -largo * 0.1), grosor: r.grosor * 0.3 + 0.8 };
    }));
    const forma = "M" + (base.x - tronco * 1.5) + " " + (H + 2) + " C" + (base.x - tronco * 0.6) + " " + (H - 26) + " " + (base.x - tronco * 0.62) + " " + (H - 50) + " " + (base.x - tronco * 0.42) + " " + (H - 84)
      + " H" + (base.x + tronco * 0.42) + " C" + (base.x + tronco * 0.62) + " " + (H - 50) + " " + (base.x + tronco * 0.6) + " " + (H - 26) + " " + (base.x + tronco * 1.5) + " " + (H + 2) + " Z";
    // primero el filo dorado de todo y luego la madera, para que no se vean uniones
    [...ramitas, ...ramas].forEach((r) => add("path", { d: r.d, fill: "none", stroke: "#94712a", "stroke-width": r.grosor + 2.6, "stroke-linecap": "round" }));
    add("path", { d: forma, fill: "#94712a", stroke: "#94712a", "stroke-width": 2.6 });
    [...ramitas, ...ramas].forEach((r) => add("path", { d: r.d, fill: "none", stroke: "#1f0f24", "stroke-width": r.grosor, "stroke-linecap": "round" }));
    add("path", { d: forma, fill: "#1f0f24" });
    ramas.forEach((r) => add("path", { d: r.d, fill: "none", stroke: "#6b3a55", "stroke-width": Math.max(1, r.grosor * 0.12), "stroke-linecap": "round", transform: "translate(" + -r.grosor * 0.22 + " 0)", "stroke-dasharray": r.grosor * 3 + " " + r.grosor * 0.8 }));

    // cada nivel comprado llena de florecitas el tramo que lleva a su flor
    const flores = svg("g", { id: "arbol-flores" });
    s.appendChild(flores);
    ramas.forEach((r) => sembrar(flores, r));

    arbol.mejoras.forEach((m) => {
      const q = punto(m, W, H), b = escena.querySelector('[data-id="' + m.id + '"]');
      b.style.left = q.x + "px";
      b.style.top = q.y + "px";
      if (m.piso === 4) {
        const t = escena.querySelector('[data-rama="' + m.rama + '"]');
        t.style.left = q.x + "px";
        t.style.top = q.y - (W < 640 ? 52 : 68) + "px";
      }
    });
    colocar.ramas = ramas;
  }

  function cubica(a, b, c, d, t) {
    const k = 1 - t, f = (p, q, r, s) => k * k * k * p + 3 * k * k * t * q + 3 * k * t * t * r + t * t * t * s;
    return { x: f(a.x, b.x, c.x, d.x), y: f(a.y, b.y, c.y, d.y) };
  }

  function sembrar(grupo, r) {
    const n = Math.round((r.m.nivel / r.m.maximo) * 7);
    for (let i = 0; i < n; i++) {
      const p = r.puntos(0.2 + ((i * 0.37) % 0.62)), lado = i % 2 ? 1 : -1, x = p.x + lado * (r.grosor / 2 + 3 + (i % 3) * 3), y = p.y - 2, t = 3.6 + (i % 3) * 1.1;
      const g = svg("g", { transform: "translate(" + x.toFixed(1) + " " + y.toFixed(1) + ") rotate(" + i * 47 + ")" });
      for (let k = 0; k < 5; k++) g.appendChild(svg("ellipse", { cx: 0, cy: -t * 0.85, rx: t * 0.62, ry: t * 0.85, fill: RAMAS[r.m.rama].petalo, transform: "rotate(" + k * 72 + ")" }));
      g.appendChild(svg("circle", { r: t * 0.4, fill: "#dcb55c" }));
      grupo.appendChild(g);
    }
  }

  // Un capullo cerrado, que se abre un poco más con cada nivel
  function dibujarFlor(s, m) {
    const abre = m.nivel / m.maximo, largo = 29 + 17 * abre, ancho = 11 + 13 * abre;
    s.replaceChildren();
    for (let k = 0; k < 5; k++) {
      const g = svg("g", { transform: "rotate(" + k * 72 + ")" });
      g.appendChild(svg("path", { class: "petalo", d: "M0 -8 C" + -ancho + " " + -largo * 0.55 + " " + -ancho * 0.9 + " " + -largo + " " + -ancho * 0.24 + " " + -largo * 1.04 + " L0 " + -largo * 0.94 + " L" + ancho * 0.24 + " " + -largo * 1.04 + " C" + ancho * 0.9 + " " + -largo + " " + ancho + " " + -largo * 0.55 + " 0 -8 Z" }));
      s.appendChild(g);
    }
    s.appendChild(svg("circle", { class: "corazon", r: 17 }));
  }

  function pintarArbol() {
    const escena = $("arbol");
    $("arbol-cuenta").textContent = arbol.compradas + " de " + arbol.total + " mejoras. Duran para siempre.";
    arbol.mejoras.forEach((m) => {
      const b = escena.querySelector('[data-id="' + m.id + '"]'), llena = m.nivel === m.maximo;
      b.className = "flor" + (m.abierta ? "" : " cerrada") + (m.nivel ? " abierta" : "") + (llena ? " llena" : "")
        + (m.abierta && !llena && m.costo <= arbol.saldo ? " lista" : "") + (m.id === elegida ? " elegida" : "");
      b.setAttribute("aria-pressed", String(m.id === elegida));
      b.setAttribute("aria-label", m.nombre + ", nivel " + m.nivel + " de " + m.maximo + (m.abierta ? "" : ", cerrada"));
      b.querySelector(".flor-nivel").textContent = m.nivel + "/" + m.maximo;
      dibujarFlor(b.querySelector(".flor-dibujo"), m);
    });
    colocar();
    pintarDetalle();
  }

  function pintarDetalle() {
    const m = arbol.mejoras.find((x) => x.id === elegida), c = $("arbol-detalle"), rama = RAMAS[m.rama];
    c.style.setProperty("--petalo", rama.petalo);
    const valores = el("div", "arbol-valores");
    const ahora = el("div");
    ahora.append(el("small", null, m.siguiente ? "Ahora" : "Al máximo"), el("strong", null, m.valor));
    valores.appendChild(ahora);
    if (m.siguiente) {
      const luego = el("div", "luego");
      luego.append(el("small", null, "Al mejorar"), el("strong", null, m.siguiente));
      valores.appendChild(luego);
    }
    const pasos = el("div", "arbol-pasos");
    pasos.setAttribute("aria-hidden", "true");
    for (let i = 0; i < m.maximo; i++) pasos.appendChild(el("i", i < m.nivel ? "hecho" : ""));
    const texto = el("div", "arbol-texto");
    texto.append(el("h3", null, m.nombre), el("p", null, m.descripcion));
    const compra = el("div", "arbol-compra");
    if (!m.siguiente) compra.appendChild(el("p", "arbol-nota", "Esta flor ya está abierta del todo."));
    else {
      const b = Recompensas.boton("arbol-comprar", "Mejorar por " + num(m.costo) + " chelines", () => comprar(m, b));
      const falta = m.costo - arbol.saldo;
      b.disabled = !m.abierta || falta > 0;
      compra.appendChild(b);
      if (!m.abierta) compra.appendChild(el("p", "arbol-nota", "Primero mejora " + m.requiere + "."));
      else if (falta > 0) compra.appendChild(el("p", "arbol-nota", "Te faltan " + num(falta) + " chelines."));
    }
    c.replaceChildren(texto, pasos, valores, compra);
  }

  async function comprar(m, boton) {
    boton.disabled = true;
    try {
      arbol = await api("/api/mejoras/comprar", "POST", { mejora: m.id });
      sonar("florecer");
      ponerSaldo(arbol.saldo);
      pintarArbol();
      const flor = $("arbol").querySelector('[data-id="' + m.id + '"]');
      if (!reducir) { flor.classList.add("floreciendo"); setTimeout(() => flor.classList.remove("floreciendo"), 700); petalos(flor, RAMAS[m.rama].petalo); }
      const otra = document.querySelector(".arbol-comprar");
      if (otra && !otra.disabled) otra.focus({ preventScroll: true });
      else flor.focus({ preventScroll: true });
      Recompensas.refrescar();
      revisarLogros(true);
    } catch (e) { mostrarError(e.message); boton.disabled = false; }
  }

  function petalos(nodo, color) {
    const r = nodo.getBoundingClientRect(), e = $("arbol").getBoundingClientRect();
    for (let i = 0; i < 16; i++) {
      const p = el("i", "petalo-suelto");
      p.style.left = r.left - e.left + r.width / 2 + "px";
      p.style.top = r.top - e.top + r.height / 2 + "px";
      p.style.background = color;
      $("arbol").appendChild(p);
      const dx = (Math.random() - 0.35) * 190, dy = 60 + Math.random() * 170;
      p.animate([{ transform: "translate(0,0) rotate(0)", opacity: 1 }, { transform: "translate(" + dx * 0.6 + "px," + (-40 - Math.random() * 40) + "px) rotate(140deg)", opacity: 1, offset: 0.3 },
        { transform: "translate(" + dx + "px," + dy + "px) rotate(" + (300 + Math.random() * 300) + "deg)", opacity: 0 }], { duration: 1500 + Math.random() * 900, easing: "ease-out" }).onfinish = () => p.remove();
    }
  }

  /* ================= Maestrías ================= */
  function medalla(m, clase) {
    const d = el("span", "mt-medalla " + RANGOS[m.rango] + " " + (clase || ""), String(m.nivel));
    d.title = "Maestría " + m.nivel + ", " + m.rango;
    return d;
  }

  async function leerMaestrias() {
    try { maestrias = await api("/api/maestrias"); } catch (e) { return; }
    pintarTarjetas();
  }

  async function abrirMaestrias() {
    await leerMaestrias();
    if (!maestrias) return mostrarError("No se pudieron leer las maestrías.");
    irA("maestrias");
    const sala = $("maestrias"), cabecera = el("div", "pg-cabecera");
    cabecera.append(el("h2", null, "Maestrías"),
      el("p", null, "Cada partida en una mesa sube su maestría, ganes o pierdas. Cada nivel da un 2\u00a0% más en lo que ganas ahí."));
    const total = el("div", "mt-total");
    total.append(el("strong", null, maestrias.suma + " de " + maestrias.maximo * maestrias.mesas.length), Recompensas.barra(maestrias.suma, maestrias.maximo * maestrias.mesas.length), el("span", null, "niveles entre todas las mesas"));
    const lista = el("div", "mt-lista");
    maestrias.mesas.forEach((m) => lista.appendChild(placaMaestria(m)));
    sala.replaceChildren(cabecera, total, lista);
  }

  function placaMaestria(m) {
    const p = el("article", "mt-placa " + RANGOS[m.rango]);
    p.dataset.juego = m.juego;
    const cuerpo = el("div", "mt-cuerpo");
    const titulo = el("h3", null, m.nombre);
    const icono = el("span", "mt-icono");
    icono.appendChild(iconoJugada(m.juego));
    const maximo = m.nivel === maestrias.maximo;
    cuerpo.append(titulo, el("p", "mt-rango", m.rango + (m.porcentaje ? ", +" + m.porcentaje + " % en lo que ganas" : "")), Recompensas.barra(m.avance, m.meta));
    cuerpo.appendChild(el("small", null, maximo ? "Has dominado esta mesa." : (m.faltan === 1 ? "Falta 1 partida" : "Faltan " + num(m.faltan) + " partidas") + " para el nivel " + (m.nivel + 1)));
    const datos = el("dl", "mt-datos");
    [["Partidas", m.partidas], ["Victorias", m.victorias], ["Mayor premio", m.mejor]].forEach(([k, v]) => {
      const d = el("div");
      d.append(el("dt", null, k), el("dd", null, num(v)));
      datos.appendChild(d);
    });
    const juego = (sesion.juegos || []).find((j) => j.id === m.juego);
    const ir = Recompensas.boton("secundario mt-ir", "Jugar", () => { sonar("tic"); abrirJuego(juego, sesion.jugadorBase); });
    ir.setAttribute("aria-label", "Jugar a " + m.nombre);
    const lado = el("div", "mt-lado");
    lado.append(icono, medalla(m, "grande"));
    p.append(lado, cuerpo, datos, ir);
    return p;
  }

  // La medalla de cada mesa en su tarjeta del lobby, y la cinta del festival
  function pintarTarjetas() {
    document.querySelectorAll(".tarjeta[data-juego]").forEach((t) => {
      t.querySelectorAll(".mt-medalla, .cinta-festival").forEach((x) => x.remove());
      const m = maestrias && maestrias.mesas.find((x) => x.juego === t.dataset.juego);
      if (m && m.nivel > 0) t.appendChild(medalla(m, "en-tarjeta"));
      const fiesta = enFestival(t.dataset.juego);
      t.classList.toggle("de-festival", fiesta);
      if (fiesta) t.appendChild(el("span", "cinta-festival", "Festival " + veces(festival.centesimas)));
    });
  }

  function vestirMesa(juego) {                      // la maestría junto al nombre de la mesa
    const m = maestrias && maestrias.mesas.find((x) => x.juego === juego.id);
    if (!m) return;
    const chip = el("span", "mt-chip " + RANGOS[m.rango]);
    chip.append(medalla(m), el("span", null, m.porcentaje ? "+" + m.porcentaje + " %" : "Maestría"));
    $("titulo").appendChild(chip);
  }

  /* ================= Festivales ================= */
  const enFestival = (id) => !!festival && festival.activo && finFestival > Date.now() && festival.juego === id;

  function ponerFestival(f) {
    if (!f) return;
    const antes = festival;
    festival = f;
    finFestival = f.activo ? Date.now() + f.milisegundos : 0;
    // el siguiente empieza solo: se pregunta al servidor cuando toca
    clearTimeout(aviso);
    aviso = setTimeout(() => Recompensas.refrescar(), Math.min(f.activo ? f.milisegundos : f.proximo, 600000) + 400);
    if (f.activo && (!antes || antes.juego !== f.juego || !antes.activo)) {
      if (antes) Recompensas.anunciar({ tipo: "festivalNuevo", juego: nombreMesa(f.juego), centesimas: f.centesimas });
    }
    latir();
    pintarTarjetas();
  }

  function latir() {
    const c = $("festival"), quedan = finFestival - Date.now();
    clearTimeout(reloj);
    if (!festival || !festival.activo || quedan <= 0) {
      c.hidden = true;
      document.body.classList.remove("en-festival");
      return;
    }
    const aqui = !$("mesa").hidden && sesion.juego && sesion.juego.id === festival.juego;
    document.body.classList.toggle("en-festival", !!aqui);
    c.hidden = $("lobby").hidden && $("mesa").hidden;
    const firma = festival.juego + festival.centesimas + aqui + $("mesa").hidden;
    if (c.dataset.firma !== firma) {
      c.dataset.firma = firma;
      c.classList.toggle("en-mesa", !$("mesa").hidden);
      const faroles = (n) => { const f = el("span", "faroles"); f.setAttribute("aria-hidden", "true"); for (let i = 0; i < n; i++) f.appendChild(el("i")); return f; };
      const texto = el("div", "fs-texto");
      texto.append(el("strong", null, aqui ? "¡Esta mesa está de festival!" : "Festival en " + nombreMesa(festival.juego)), el("span", null, "Lo que ganes ahí vale " + veces(festival.centesimas)));
      if (aqui) texto.lastChild.textContent = "Lo que ganes vale " + veces(festival.centesimas);
      const tiempo = el("span", "fs-tiempo");
      c.replaceChildren(faroles(3), texto, tiempo);
      if (!aqui) c.appendChild(Recompensas.boton("fs-ir", "Ir a la mesa", () => {
        const j = (sesion.juegos || []).find((x) => x.id === festival.juego);
        if (j) { sonar("tic"); abrirJuego(j, sesion.jugadorBase); }
      }));
      c.appendChild(faroles(3));
    }
    const s = Math.ceil(quedan / 1000);
    c.querySelector(".fs-tiempo").textContent = Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
    c.classList.toggle("final", s <= 20);
    reloj = setTimeout(latir, 1000 - ((Date.now() - finFestival) % 1000 + 1000) % 1000 + 5);
  }

  /* ================= Accesos ================= */
  function alCambiar(pantalla) {                    // la llama irA() en app.js
    $("mejoras").hidden = pantalla !== "mejoras";
    $("maestrias").hidden = pantalla !== "maestrias";
    [["mejoras-barra", "mejoras", "Mejoras"], ["maestrias-barra", "maestrias", "Maestrías"]].forEach(([id, p, nombre]) => {
      $(id).hidden = pantalla === "mesa" || pantalla === "jefes";
      $(id).textContent = pantalla === p ? "Mesas" : nombre;
      $(id).classList.toggle("aqui", pantalla === p);
    });
    if (pantalla === "lobby") leerMaestrias();
    latir();
  }

  function puntoMejoras(n) {                        // un punto en el botón cuando hay algo que puedes comprar
    $("mejoras-barra").classList.toggle("con-novedad", n > 0);
    $("mejoras-barra").title = n > 0 ? "Puedes comprar " + (n === 1 ? "una mejora" : n + " mejoras") : "";
  }

  async function iniciar() {
    await leerMaestrias();
    $("mejoras-barra").addEventListener("click", () => { sonar("tic"); if ($("mejoras").hidden) abrirMejoras(); else irA("lobby"); });
    $("maestrias-barra").addEventListener("click", () => { sonar("tic"); if ($("maestrias").hidden) abrirMaestrias(); else irA("lobby"); });
  }

  return { iniciar, alCambiar, vestirMesa, ponerFestival, puntoMejoras, leerMaestrias, abrirMejoras, abrirMaestrias, medalla, enFestival };
})();
