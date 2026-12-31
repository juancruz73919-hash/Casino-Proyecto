"use strict";
/*
  La zona de apuesta: el estuche de fichas, las fichas que vuelan a la mesa, los botones rápidos,
  el botón grande de jugar y el ambiente según lo que arriesgas. Quien valida la apuesta es el servidor.
*/

/* Cada juego tiene su verbo y su dibujo. auto: con una sola pulsación se apuesta y se juega. */
const JUGADAS = {
  blackjack: { verbo: "Repartir" },
  dados: { verbo: "Lanzar", auto: true },
  tragamonedas: { verbo: "Tirar", auto: true },
  ruleta: { verbo: "Girar", auto: true },
  carreras: { verbo: "A correr" },
  ruleta_europea: { verbo: "Al tapete" },
  crash: { verbo: "Despegar" },
  torre: { verbo: "Subir" },
  pesca: { verbo: "Pescar", auto: true },
};
const jugadaDe = (juego) => (juego && JUGADAS[juego.id]) || { verbo: "Apostar" };

/* ---------- límites ---------- */
function saldoActual() { return saldoAnterior || 0; }
function topeApuesta() {                         // lo más que puedes apostar ahora mismo
  const j = sesion.jugador;
  if (!j) return 0;
  return j.ilimitado ? j.apuestaMaxima : Math.min(j.apuestaMaxima, saldoActual());
}
function nivelParaFicha(valor) {                 // nivel que abre esa ficha (0 = ya está abierta)
  if (!sesion.jugador || valor <= sesion.jugador.apuestaMaxima) return 0;
  const l = Recompensas.limites().find((x) => x.maximo >= valor);
  return l ? l.nivel : 0;
}

/* En pantallas bajas no cabe todo: mueve la vista para que se vea esa parte por encima de la bandeja. */
function asomar(nodo, suave) {
  if (!nodo || $("mesa").hidden) return;
  const r = nodo.getBoundingClientRect();
  if (!r.height) return;
  const suelo = ($("apuesta").hidden ? innerHeight : Math.min(innerHeight, innerHeight - $("apuesta").offsetHeight)) - 8;
  let y = 0;
  if (r.bottom > suelo) y = r.bottom - suelo;
  if (r.top - y < 8) y = r.top - 8;               // si no cabe entero, manda la parte de arriba
  if (Math.abs(y) > 1 && (r.top < 0 || r.bottom > suelo)) scrollBy({ top: y, behavior: suave && !reducir ? "smooth" : "auto" });
}

/* ---------- cambiar la apuesta ---------- */
function recordarFichas() {                      // para «Deshacer»
  sesion.historial.push(Object.assign({}, sesion.fichas));
  if (sesion.historial.length > 40) sesion.historial.shift();
}

function refrescarApuesta(animar) {              // el monto sale de las fichas que hay sobre la mesa
  const monto = sumaFichas();
  $("monto").value = monto > 0 ? String(monto) : "";
  mostrarPila(monto, "Tu apuesta", "", animar);
}

function apostarMonto(monto) {
  clearTimeout(sesion.temporizadorPila);
  mostrarError("");
  recordarFichas();
  sesion.fichas = fichasDeMonto(monto);
  sonar("fichas");
  refrescarApuesta(true);
}

// desde = punto de la pantalla del que sale la ficha (el estuche, o donde la soltaste)
function agregarFicha(valor, desde) {
  clearTimeout(sesion.temporizadorPila);
  const nivel = nivelParaFicha(valor), max = sesion.jugador.apuestaMaxima, n = (x) => x.toLocaleString("es", MILES);
  if (nivel) return mostrarError("La ficha de " + n(valor) + " se abre en el nivel " + nivel + ".");
  if (valorApuesta() + valor > max) return mostrarError("La apuesta máxima es " + n(max) + ".");
  if (valorApuesta() + valor > topeApuesta()) return mostrarError("No te alcanza para otra ficha de " + n(valor) + ".");
  mostrarError("");
  gesto("apostar");
  if (sumaFichas() !== valorApuesta()) sesion.fichas = fichasDeMonto(valorApuesta());   // por si escribiste el monto a mano
  recordarFichas();
  sesion.fichas[valor] = (sesion.fichas[valor] || 0) + 1;
  if (reducir || !desde) { sonar("ficha"); return refrescarApuesta(true); }
  sesion.enVuelo[valor] = (sesion.enVuelo[valor] || 0) + 1;
  asomar($("pila"));
  refrescarApuesta("vuelo");                     // el monto ya cuenta; la ficha se ve al aterrizar
  volarFicha(valor, desde);
}

function volarFicha(valor, desde) {
  const hueco = () => document.querySelector('.pila-col[data-valor="' + valor + '"] .en-vuelo');
  const destino = hueco();
  const aterrizar = () => {
    sesion.enVuelo[valor] = Math.max(0, (sesion.enVuelo[valor] || 0) - 1);
    const f = hueco();
    if (!f) return;
    f.classList.remove("en-vuelo");
    f.classList.add("bota");
    const col = f.parentNode;
    if (col.childElementCount >= 6) { col.classList.remove("tiembla"); void col.offsetWidth; col.classList.add("tiembla"); }
    sonar("ficha");
  };
  if (!destino) return aterrizar();
  const r = destino.getBoundingClientRect();
  const x = r.left + r.width / 2, y = r.top + r.height / 2;
  const f = crearFicha(valor, "volando");
  f.style.left = (desde.x - 27) + "px";
  f.style.top = (desde.y - 27) + "px";
  document.body.appendChild(f);
  const dx = x - desde.x, dy = y - desde.y, alto = Math.min(0, dy) - 46;
  const anim = f.animate([
    { transform: "translate(0,0) rotate(0deg) scale(1.08)", easing: "cubic-bezier(.2,.7,.5,1)" },
    { transform: "translate(" + dx * 0.6 + "px," + alto + "px) rotate(300deg) scale(1.22)", offset: 0.58, easing: "cubic-bezier(.5,0,.9,.6)" },
    { transform: "translate(" + dx + "px," + dy + "px) rotate(540deg) scale(1)" },
  ], { duration: 340 });
  anim.onfinish = anim.oncancel = () => { f.remove(); aterrizar(); };
}

function quitarFicha(valor) {                    // tocar un montón de la mesa quita una ficha (solo entre rondas)
  if ($("apuesta").hidden || $("jugar").disabled || !sesion.fichas[valor]) return;
  clearTimeout(sesion.temporizadorPila);
  recordarFichas();
  sesion.fichas[valor]--;
  sonar("ficha", { suave: true });
  refrescarApuesta();
}

/* ---------- arrastrar una ficha hasta la mesa ---------- */
function hacerArrastrable(b, valor) {
  let inicio = null, sombra = null, arrastro = false;
  const zona = () => document.querySelector(".base-mesa");
  const dentro = (ev) => {
    const r = zona().getBoundingClientRect();
    return ev.clientX > r.left && ev.clientX < r.right && ev.clientY > r.top - 60 && ev.clientY < r.bottom;
  };
  const soltar = () => { inicio = null; if (sombra) sombra.remove(); sombra = null; zona().classList.remove("recibe"); };
  b.addEventListener("pointerdown", (ev) => { if (ev.button === 0) { inicio = { x: ev.clientX, y: ev.clientY }; arrastro = false; } });
  b.addEventListener("pointermove", (ev) => {
    if (!inicio) return;
    if (!sombra) {
      if (Math.hypot(ev.clientX - inicio.x, ev.clientY - inicio.y) < 9 || b.classList.contains("cerrada")) return;
      b.setPointerCapture(ev.pointerId);
      arrastro = true;
      sombra = crearFicha(valor, "volando en-mano");
      document.body.appendChild(sombra);
      sonar("ficha", { suave: true });
    }
    sombra.style.left = (ev.clientX - 27) + "px";
    sombra.style.top = (ev.clientY - 27) + "px";
    zona().classList.toggle("recibe", dentro(ev));
  });
  b.addEventListener("pointerup", (ev) => {
    const caer = sombra && dentro(ev);
    soltar();
    if (caer) agregarFicha(valor, { x: ev.clientX, y: ev.clientY });
  });
  b.addEventListener("pointercancel", soltar);
  b.addEventListener("click", () => {
    if (arrastro) { arrastro = false; return; }  // el arrastre ya la puso (o la devolvió)
    const r = b.getBoundingClientRect();
    agregarFicha(valor, { x: r.left + r.width / 2, y: r.top + r.height / 2 });
  });
}

/* ---------- el estuche ---------- */
function crearFichas() {
  const cont = $("fichas");
  const cerradas = new Set([...cont.querySelectorAll(".cerrada")].map((x) => x.dataset.valor));
  cont.replaceChildren();
  SELECTOR_FICHAS.forEach((v) => {
    const nivel = nivelParaFicha(v);
    const ranura = el("div", "ranura");
    const b = crearFicha(v, "ficha" + (nivel ? " cerrada" : ""), "button");
    b.type = "button";
    b.setAttribute("aria-label", nivel ? "Ficha de " + v + ", se abre en el nivel " + nivel : "Añadir una ficha de " + v);
    if (!nivel && cerradas.has(String(v))) ranura.classList.add("estreno");   // acabas de subir de nivel
    hacerArrastrable(b, v);
    ranura.appendChild(b);
    if (nivel) {
      const c = svg("svg", { viewBox: "0 0 24 24", class: "candado", "aria-hidden": "true" });
      c.append(svg("path", { d: "M7 11V8a5 5 0 0 1 10 0v3", class: "arco" }), svg("rect", { x: 4.5, y: 10.5, width: 15, height: 10.5, rx: 2 }), svg("circle", { cx: 12, cy: 15.5, r: 1.7, class: "ojo" }));
      ranura.append(c, el("small", null, "Nivel " + nivel));
    }
    cont.appendChild(ranura);
  });
  actualizarApuesta();
}

/* ---------- botones rápidos ---------- */
const RAPIDOS = {
  mitad: ["½", "Apostar la mitad", () => apostarMonto(Math.max(sesion.jugador.apuestaMinima, Math.floor(valorApuesta() / 2)))],
  doble: ["×2", "Apostar el doble", () => apostarMonto(Math.min(topeApuesta(), valorApuesta() * 2))],
  maximo: ["Máximo", "Apostar lo máximo posible", () => apostarMonto(topeApuesta())],
  deshacer: ["Deshacer", "Deshacer el último cambio", () => {
    clearTimeout(sesion.temporizadorPila);
    sesion.fichas = sesion.historial.pop() || {};
    sonar("ficha", { suave: true });
    refrescarApuesta();
  }],
  limpiar: ["Limpiar", "Quitar todas las fichas", () => {
    clearTimeout(sesion.temporizadorPila);
    recordarFichas();
    sesion.fichas = {};
    sonar("fichas");
    refrescarApuesta();
  }],
  repetir: ["Repetir", "Volver a poner la última apuesta", () => {
    clearTimeout(sesion.temporizadorPila);
    mostrarError("");
    recordarFichas();
    sesion.fichas = Object.assign({}, sesion.ultima.fichas);
    sonar("fichas");
    refrescarApuesta(true);
  }],
};

/* ---------- el botón de jugar ---------- */
function iconoJugada(id) {
  const s = svg("svg", { viewBox: "0 0 48 48", class: "jugar-icono", "aria-hidden": "true" });
  const add = (t, a) => s.appendChild(svg(t, a));
  if (id === "blackjack") {
    add("rect", { x: 8, y: 9, width: 20, height: 29, rx: 3, transform: "rotate(-12 18 24)" });
    add("rect", { x: 20, y: 9, width: 20, height: 29, rx: 3, transform: "rotate(10 30 24)" });
    add("path", { d: "M31 17c4 5 6 6 6 9a3 3 0 0 1-5 2l1 4h-5l1-4a3 3 0 0 1-5-2c0-3 3-4 7-9z", class: "tinta", transform: "rotate(10 30 24)" });
  } else if (id === "dados") {
    add("rect", { x: 5, y: 17, width: 23, height: 23, rx: 5, transform: "rotate(-10 16 28)" });
    add("rect", { x: 21, y: 7, width: 22, height: 22, rx: 5, transform: "rotate(12 32 18)" });
    [[11, 24], [16.5, 28.5], [22, 33], [27, 13], [36, 22], [32, 18]].forEach(([cx, cy]) => add("circle", { cx, cy, r: 2.2, class: "tinta" }));
  } else if (id === "tragamonedas") {
    add("rect", { x: 9, y: 34, width: 30, height: 8, rx: 3 });
    const g = svg("g", { class: "jugar-palanca" });
    g.append(svg("rect", { x: 22, y: 12, width: 4, height: 24, rx: 2 }), svg("circle", { cx: 24, cy: 10, r: 7 }));
    s.appendChild(g);
  } else if (id === "ruleta" || id === "ruleta_europea") {
    add("circle", { cx: 24, cy: 24, r: 17, class: "linea" });
    for (let i = 0; i < 8; i++) add("path", { d: "M24 24V7", class: "linea fina", transform: "rotate(" + i * 45 + " 24 24)" });
    add("circle", { cx: 24, cy: 24, r: 5 });
    if (id === "ruleta_europea") add("circle", { cx: 36, cy: 12, r: 4 });
  } else if (id === "crash") {
    const g = svg("g", { transform: "rotate(35 24 24)" });
    g.append(svg("path", { d: "M24 4c7 7 8 17 5 26H19C16 21 17 11 24 4z" }), svg("path", { d: "M17 23l-7 11 8-3zM31 23l7 11-8-3zM20 33h8l-4 10z" }), svg("circle", { cx: 24, cy: 17, r: 3, class: "tinta" }));
    s.appendChild(g);
  } else if (id === "torre") {
    add("path", { d: "M4 19Q10 17 13 10H35Q38 17 44 19V22H4zM4 34Q10 32 13 25H35Q38 32 44 34V37H4zM11 37H37V44H11zM22 2h4v8h-4z" });
    add("path", { d: "M20 44v-3a4 4 0 0 1 8 0v3z", class: "tinta" });
  } else if (id === "pesca") {
    add("path", { d: "M3 25Q17 8 33 19L45 10Q41 25 45 40L33 31Q17 42 3 25z" });
    add("circle", { cx: 13, cy: 22, r: 2.3, class: "tinta" });
  } else if (id === "raspa") {                    // un cartón a medio raspar
    add("path", { d: "M8 8h32a3 3 0 0 1 3 3v6a4 4 0 0 0 0 8v12a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V25a4 4 0 0 0 0-8v-6a3 3 0 0 1 3-3z" });
    add("path", { d: "M12 30l6-14 4 14 6-14 4 14 5-12", class: "linea trazo-tinta" });
  } else {                                        // carreras y cualquier juego nuevo: una herradura
    add("path", { d: "M13 40C4 20 12 7 24 7s20 13 11 33", class: "linea" });
  }
  return s;
}

function vestirBotonJugar(juego) {
  const b = $("jugar");
  b.dataset.juego = juego.id;
  b.querySelector(".jugar-dibujo").replaceChildren(iconoJugada(juego.id));
}

// Todo lo que depende del monto, del saldo o del límite. Se llama tras cada cambio.
function actualizarApuesta() {
  const b = $("jugar"), j = sesion.jugador;
  if (!b || !j || !sesion.juego) return;
  const monto = valorApuesta(), tope = topeApuesta(), jugada = jugadaDe(sesion.juego);
  const falta = monto > 0 && monto > tope;
  const listo = monto >= j.apuestaMinima && !falta;
  const otra = listo && sesion.rondaId !== null && monto === sesion.apuesta;
  b.classList.toggle("listo", listo);
  b.classList.toggle("falta", falta);
  b.querySelector(".jugar-verbo").textContent = falta ? "No te alcanza" : !listo ? "Pon fichas" : otra ? "Otra vez" : jugada.verbo;
  b.querySelector(".jugar-monto").textContent = monto > 0 ? monto.toLocaleString("es", MILES) : "";

  document.querySelectorAll("#fichas .ficha").forEach((f) => f.classList.toggle("lejana", !f.classList.contains("cerrada") && monto + Number(f.dataset.valor) > tope));
  const r = $("rapidos");
  const usar = (id, si) => { r.querySelector('[data-rapido="' + id + '"]').classList.toggle("quieto", !si); };
  usar("mitad", monto > j.apuestaMinima);
  usar("doble", monto > 0 && monto < tope);
  usar("maximo", tope >= j.apuestaMinima && monto !== tope);
  usar("deshacer", sesion.historial.length > 0);
  usar("limpiar", monto > 0);
  usar("repetir", !!sesion.ultima && sesion.ultima.monto !== monto && sesion.ultima.monto <= tope);
  if (!$("apuesta").hidden && !b.disabled) ambiente(monto, tope);
}

/* ---------- ambiente según lo que arriesgas ---------- */
const FRASES_ZORRO = ["¿Todo a la mesa?", "Vaya, vas en serio…", "Hmm. Apuesta fuerte."];
function ambiente(monto, tope) {
  const f = document.querySelector(".fieltro");
  const parte = sesion.jugador.ilimitado ? monto / tope : monto / Math.max(1, saldoActual());
  const todo = monto > 0 && monto === tope;
  f.style.setProperty("--riesgo", Math.min(1, todo ? 1 : parte * 0.8).toFixed(2));
  const antes = f.classList.contains("todo-o-nada");
  f.classList.toggle("todo-o-nada", todo);
  const crupier = $("crupier");
  if (!todo || antes || !crupier || crupier.hidden) return;
  sonar("latido");
  const viejo = crupier.querySelector(".crupier-globo");
  if (viejo) viejo.remove();
  const globo = el("div", "crupier-globo", FRASES_ZORRO[Math.floor(Math.random() * FRASES_ZORRO.length)]);
  globo.setAttribute("aria-hidden", "true");
  crupier.appendChild(globo);
  setTimeout(() => globo.remove(), 2600);
}

/* ---------- jugar ---------- */
function jugar() {
  if ($("apuesta").hidden || $("jugar").disabled) return;
  const monto = Number($("monto").value), j = sesion.jugador, n = (x) => x.toLocaleString("es", MILES);
  if (!Number.isInteger(monto)) return mostrarError("La apuesta debe ser un número entero.");
  if (monto < j.apuestaMinima) return mostrarError("Apuesta mínima: " + n(j.apuestaMinima) + ". Toca o arrastra las fichas para apostar.");
  if (monto > j.apuestaMaxima) return mostrarError("Apuesta máxima: " + n(j.apuestaMaxima) + ".");
  if (monto > topeApuesta()) return mostrarError("Te faltan " + chelines(monto - topeApuesta()) + " para esa apuesta.");
  clearTimeout(sesion.temporizadorPila);
  sesion.apuesta = monto;
  if (sumaFichas() !== monto) sesion.fichas = fichasDeMonto(monto);
  sesion.ultima = { monto, fichas: Object.assign({}, sesion.fichas) };
  sesion.historial = [];
  const auto = jugadaDe(sesion.juego).auto, id = sesion.juego.id;
  gesto(auto ? "lanzar" : "apostar");
  sonar("jugar");
  asomar($("tablero"), true);
  ejecutar(async () => {
    const r = await api("/api/rondas", "POST", { juego: id, monto });
    if (!auto || r.estado.accionesDisponibles.length !== 1) return r;
    try { return await api(rutaAccion(r.rondaId), "POST", { accion: r.estado.accionesDisponibles[0], parametros: {} }); }
    catch (e) { await dibujarRonda(r); throw e; }   // la ronda quedó abierta: se muestra su botón para seguir
  });
}

function prepararApuesta() {
  Object.entries(RAPIDOS).forEach(([id, [texto, ayuda, accion]]) => {
    const b = el("button", "rapido", texto);
    b.type = "button";
    b.dataset.rapido = id;
    b.title = ayuda;
    b.setAttribute("aria-label", ayuda);
    b.addEventListener("click", () => { if (!b.classList.contains("quieto")) accion(); });
    $("rapidos").insertBefore(b, $("rapidos").querySelector(".exacto"));
  });
  $("apuesta").noValidate = true;                // validamos nosotros, con mensajes en español
  $("apuesta").addEventListener("submit", (ev) => { ev.preventDefault(); jugar(); });
  $("monto").addEventListener("focus", recordarFichas);
  $("monto").addEventListener("input", () => {   // si escribes el monto, la mesa lo reparte en fichas
    clearTimeout(sesion.temporizadorPila);
    sesion.fichas = fichasDeMonto(Math.min(valorApuesta(), sesion.jugador.apuestaMaxima * 10));
    mostrarPila(valorApuesta(), "Tu apuesta");
  });
  document.querySelector(".fieltro").prepend(el("div", "aura"));
  document.addEventListener("keydown", (ev) => { // la barra espaciadora también juega
    if (ev.code !== "Space" || ev.repeat || ev.target !== document.body) return;
    if ($("mesa").hidden || $("apuesta").hidden || $("jugar").disabled || document.querySelector(".rc-velo, .modal:not([hidden])")) return;
    ev.preventDefault();
    jugar();
  });
}
