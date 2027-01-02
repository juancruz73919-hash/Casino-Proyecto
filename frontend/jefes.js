"use strict";
/*
  La carrera de jefes: cinco peleas con dados. Todo lo decide el servidor (CarreraJefes.java);
  cada respuesta trae "sucesos" en orden y aquí se representan uno a uno.
*/
const Jefes = (() => {
  let D = null, ocupado = false, seleccion = new Set(), entrada = 0, arena = null;
  const num = (n) => n.toLocaleString("es", MILES);
  const veces = (c) => "×" + (c / 100).toLocaleString("es", { maximumFractionDigits: 2 });
  const jefeDe = (c) => D.jefes[c.indice];
  const boton = (clase, texto, alPulsar) => { const b = el("button", clase, texto); b.type = "button"; b.addEventListener("click", alPulsar); return b; };
  const extra = (j) => [j.cofres && j.cofres + (j.cofres > 1 ? " cofres" : " cofre"), j.tiradas && j.tiradas + (j.tiradas > 1 ? " tiradas de gacha" : " tirada de gacha")].filter(Boolean).join(" y ");
  const seguirAqui = () => !$("jefes").hidden && arena && arena.isConnected;
  const espera = (ms) => pausa(reducir ? 0 : ms);

  /* ---------- en el lobby ---------- */
  function textoBoton() { return D && D.carrera ? "Seguir la carrera de jefes" : "Carrera de jefes"; }
  function botonPanel() {
    const b = boton("rc-jefes listo", textoBoton(), () => { sonar("tic"); abrir(); });
    return b;
  }
  async function refrescar() {                         // al volver al lobby: el botón y el portal dicen si hay carrera a medias
    try { D = await api("/api/jefes"); } catch (e) { return; }
    document.querySelectorAll(".rc-jefes").forEach((b) => { b.textContent = textoBoton(); });
    const t = document.querySelector(".portal-texto");
    if (t) t.textContent = D.carrera ? "Te espera " + jefeDe(D.carrera).nombre + ". Sigue donde lo dejaste." : D.completadas ? "Los has vencido a todos " + (D.completadas > 1 ? D.completadas + " veces" : "una vez") + ". ¿Otra?" : D.mejor ? "Tu mejor carrera: " + D.mejor + " de 5 jefes." : "Cinco peleas con dados, cada una más difícil y mejor pagada.";
  }
  function portal() {                                  // la puerta al final de la calle
    const b = boton("portal-jefes", null, () => { sonar("tic"); abrir(); }), fila = el("span", "portal-fila"), texto = el("span", "portal-letras");
    b.id = "portal-jefes";
    ["tanuki", "kappa", "dragon", "tengu", "oni"].forEach((id) => fila.appendChild(ArteJefes.dibujar(id)));
    texto.append(el("strong", null, "Carrera de jefes"), el("span", "portal-texto", "Cinco peleas con dados, cada una más difícil y mejor pagada."));
    b.append(fila, texto);
    return b;
  }

  /* ---------- pantalla ---------- */
  async function abrir() {
    try { D = await api("/api/jefes"); } catch (e) { return mostrarError(e.message); }
    Puertas.cruzar(() => { irA("jefes"); $("titulo").textContent = "Carrera de jefes"; ocupado = false; pintar(); });
  }
  function pintar() {
    seleccion = new Set();
    ponerSaldo(D.saldo);
    if (!D.carrera) return pintarEntrada();
    pintarArena();
    if (D.carrera.descanso) pintarDescanso();
  }

  function pintarEntrada() {
    const caja = el("div", "jp jp-entrada"), biombo = el("div", "biombo");
    D.jefes.forEach((j, i) => {
      const p = el("article", "hoja-jefe"), cuadro = el("div", "hoja-cuadro"), pie = el("div", "hoja-pie");
      cuadro.append(ArteJefes.escenario(j.id), ArteJefes.dibujar(j.id));
      if (j.tieneCarta) { const c = el("span", "hoja-carta"); c.appendChild(dibujarHanafuda(j.carta)); c.title = "Ya tienes su carta"; cuadro.appendChild(c); }
      pie.append(el("h3", null, j.nombre), el("p", "hoja-regla", j.regla), el("p", "hoja-pago", "Paga " + veces(j.pago)), el("p", "hoja-extra", [extra(j), j.tieneCarta ? "" : "su carta"].filter(Boolean).join(", ").replace(/^./, (x) => "+ " + x)));
      p.append(cuadro, pie);
      biombo.appendChild(p);
    });
    const max = Math.min(D.entradaMaxima, D.saldo), puede = max >= D.entradaMinima;
    const panel = el("div", "jp-taquilla"), fichas = el("div", "jp-entradas");
    entrada = Math.max(D.entradaMinima, Math.min(entrada || 1000, Math.max(max, D.entradaMinima)));
    const empezar = boton("jp-empezar", "", () => { if (!ocupado) mandar("empezar", { entrada }); });
    const marcar = () => { empezar.textContent = puede ? "Empezar por " + num(entrada) : "Necesitas " + num(D.entradaMinima) + " chelines"; fichas.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(Number(b.dataset.n) === entrada))); };
    empezar.disabled = !puede;
    [500, 1000, 2000, 5000, 10000].forEach((n) => {
      const b = boton("", num(n), () => { entrada = n; sonar("ficha"); marcar(); });
      b.dataset.n = String(n);
      b.disabled = n > max;
      if (n > D.entradaMaxima) b.title = "Sube de nivel para pagar entradas más altas";
      fichas.appendChild(b);
    });
    const reglas = el("p", "jp-reglas", "Lanza cinco dados, guarda los buenos y relanza. Tu combinación es el daño que haces. Tras cada jefe decides: cobrar el botín e irte, o seguir. Si te derrotan, pierdes el botín.");
    const izq = el("div");
    izq.append(el("h2", null, "Elige tu entrada"), reglas);
    const der = el("div", "jp-compra");
    der.append(fichas, empezar);
    panel.append(izq, der);
    caja.append(biombo, panel);
    $("jefes").replaceChildren(caja);
    arena = caja;
    marcar();
    if (!reducir) biombo.querySelectorAll(".hoja-jefe").forEach((h, i) => h.animate([{ transform: "perspective(1400px) rotateY(" + (i % 2 ? -70 : 70) + "deg)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 620, delay: 90 * i, easing: "cubic-bezier(.2, .8, .3, 1)", fill: "backwards" }));
  }

  /* ---------- la pelea ---------- */
  function barraVida(clase, nombre) {
    const b = el("div", "jp-vida " + clase), t = el("div", "jp-tubo");
    t.append(el("i", "resto"), el("i", "lleno"));
    b.append(el("span", "jp-vida-nombre", nombre), t, el("strong", "jp-vida-cifra"));
    b.poner = (v, max) => { t.style.setProperty("--v", ((v / max) * 100).toFixed(1) + "%"); b.lastChild.textContent = v + " / " + max; b.classList.toggle("critica", v > 0 && v / max <= 0.3); };
    return b;
  }

  function pintarArena() {
    const c = D.carrera, j = jefeDe(c), a = el("div", "jp jp-arena lugar-" + j.id);
    const senda = el("ol", "jp-senda");
    D.jefes.forEach((x, i) => { const li = el("li", i < c.indice || (i === c.indice && c.descanso) ? "vencido" : i === c.indice ? "ahora" : "", String(i + 1)); li.title = x.nombre + ", paga " + veces(x.pago); senda.appendChild(li); });
    const cabeza = el("div", "jp-cabeza");
    a.vidaJefe = barraVida("de-jefe", j.nombre + ", " + j.apodo.charAt(0).toLowerCase() + j.apodo.slice(1));
    cabeza.append(senda, a.vidaJefe);

    const truco = el("aside", "jp-truco");
    truco.append(el("h3", null, "Su truco"), el("p", null, j.regla));
    a.ventajas = el("ul", "jp-ventajas");
    truco.appendChild(a.ventajas);
    let seguro = false;
    const rendir = boton("jp-rendirse", "Rendirme", () => { if (ocupado) return; if (!seguro) { seguro = true; rendir.textContent = "¿Seguro? Pierdes la carrera"; setTimeout(() => { seguro = false; rendir.textContent = "Rendirme"; }, 3500); return; } mandar("rendirse"); });
    truco.appendChild(rendir);

    const tabla = el("aside", "jp-tabla");
    tabla.append(el("h3", null, "Daño"), el("p", null, "Base más la suma de los dados"));
    const filas = el("ul");
    D.combinaciones.slice().reverse().forEach((x) => { const li = el("li"); li.dataset.nombre = x.nombre; li.append(el("span", null, x.nombre), el("b", null, String(x.base))); filas.appendChild(li); });
    tabla.appendChild(filas);
    a.tabla = filas;

    a.escena = el("div", "jp-escena");
    a.jefe = ArteJefes.dibujar(j.id);
    a.aviso = el("div", "jp-aviso");
    a.escena.append(el("span", "jp-sombra"), a.jefe, a.aviso);

    const mesa = el("div", "jp-mesa"), yo = el("div", "jp-yo"), medio = el("div", "jp-medio");
    a.vidaMia = barraVida("mia", "Tu vida");
    a.botin = el("p", "jp-botin");
    yo.append(a.vidaMia, a.botin);
    a.bandeja = el("div", "jp-bandeja");
    a.frase = el("p", "jp-frase");
    a.frase.setAttribute("role", "status");
    medio.append(a.bandeja, a.frase);
    a.mandos = el("div", "jp-mandos");
    a.lanzar = boton("jp-lanzar", "Lanzar dados", () => { if (!ocupado) mandar("lanzar", { guardados: [...seleccion] }); });
    a.atacar = boton("jp-atacar", "Atacar", () => { if (!ocupado) mandar("atacar"); });
    a.cubrir = boton("jp-cubrir", "Cubrirme", () => { if (!ocupado) mandar("cubrirse"); });
    a.mandos.append(a.lanzar, a.atacar, a.cubrir);
    mesa.append(yo, medio, a.mandos);
    a.append(ArteJefes.escenario(j.id), cabeza, truco, tabla, a.escena, mesa);
    $("jefes").replaceChildren(a);
    arena = a;
    if (j.id === "dragon" || j.id === "tengu") a.escena.appendChild(el("i", "jp-viento"));
    actualizar([]);
    if (c.turno === 1 && !c.dados.length && !c.descanso && !reducir) {
      a.jefe.animate([{ transform: "translateY(-60%) scale(1.5)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 520, easing: "cubic-bezier(.3, 1.3, .5, 1)" });
      setTimeout(() => { if (arena === a) { sonar("rugido"); temblar(6); } }, 380);
    }
  }

  // pone la pantalla igual que el servidor; 'rodados' = dados que acaban de caer
  function actualizar(rodados) {
    const a = arena, c = D.carrera;
    if (!c) return;
    const j = jefeDe(c), hay = c.dados.length > 0;
    a.vidaJefe.poner(c.vidaJefe, c.vidaJefeMaxima);
    a.vidaMia.poner(c.vida, c.vidaMaxima);
    a.classList.toggle("furia", c.furia);
    a.jefe.classList.toggle("duerme", c.dormido);
    a.aviso.replaceChildren(el("span", null, c.dormido ? "Se quedó dormido" : c.furia ? "¡Furioso! Va a pegarte" : "Va a pegarte"), ...(c.dormido ? [el("strong", null, "zzz")] : [el("strong", null, String(c.golpe))]));
    a.aviso.classList.toggle("grave", !c.dormido && c.golpe >= c.vida);
    a.aviso.hidden = c.descanso;
    a.botin.textContent = c.indice ? "Botín en juego: " + num((c.entrada * D.jefes[c.indice - 1].pago) / 100) : "Entrada: " + num(c.entrada);
    a.ventajas.replaceChildren(...c.ventajas.map((v) => { const li = el("li"); li.append(el("b", null, v.nombre), el("span", null, v.texto)); return li; }));
    if (!hay) seleccion = new Set();

    a.bandeja.replaceChildren(...[0, 1, 2, 3, 4].map((i) => {
      if (!hay) return el("span", "jp-hueco" + (i === c.congelado ? " congelado" : ""));
      const n = c.dados[i], b = boton("jp-dado" + (i === c.congelado ? " congelado" : ""), null, () => guardar(i)), d = dado3d(n), torcido = (i % 2 ? 1 : -1) * 0.55;
      d.removeAttribute("role"); d.removeAttribute("aria-label");
      b.appendChild(d);
      b.dataset.n = String(n);
      b.setAttribute("aria-label", "Dado " + (i + 1) + ": " + n + (i === c.congelado ? ", congelado" : ""));
      posarDado(d, n, torcido);
      if (rodados.includes(i) && !reducir) lanzarDado(d, n, torcido, false, rodados.indexOf(i) * 55, 820);
      return b;
    }));
    marcarGuardados();
    a.tabla.querySelectorAll("li").forEach((li) => li.classList.toggle("toca", hay && li.dataset.nombre === c.combinacion.nombre));
    a.lanzar.textContent = !hay ? "Lanzar dados" : c.relanzamientos ? "Relanzar (" + (c.relanzamientos === 1 ? "queda 1" : "quedan " + c.relanzamientos) + ")" : "Sin relanzamientos";
    a.atacar.textContent = hay ? "Atacar: " + c.combinacion.puntos : "Atacar";
    a.cubrir.textContent = hay ? "Cubrirme: paro " + Math.min(c.combinacion.puntos, c.golpe) : "Cubrirme";
    a.lanzar.classList.toggle("principal", !hay);
    a.atacar.classList.toggle("remata", hay && c.combinacion.puntos >= c.vidaJefe);
    a.frase.replaceChildren();
    if (!hay) a.frase.textContent = c.viento ? "El viento te quita un relanzamiento este turno." : c.congelado >= 0 ? "El dado marcado saldrá congelado: no podrás relanzarlo." : "Turno " + c.turno + ". Lanza los dados.";
    else a.frase.append(el("strong", null, c.combinacion.nombre), el("span", null, c.relanzamientos ? "Toca los que quieras guardar y relanza el resto." : "Ataca o cúbrete."));
    habilitar();
  }
  function guardar(i) {
    const c = D.carrera;
    if (ocupado || !c.relanzamientos || i === c.congelado) return;
    if (seleccion.has(i)) seleccion.delete(i); else seleccion.add(i);
    sonar("ficha");
    marcarGuardados();
    habilitar();
  }
  function marcarGuardados() {
    arena.bandeja.querySelectorAll(".jp-dado").forEach((b, i) => { b.classList.toggle("guardado", seleccion.has(i)); b.setAttribute("aria-pressed", String(seleccion.has(i))); });
  }
  function habilitar() {
    const c = D.carrera, hay = c.dados.length > 0, sueltos = [0, 1, 2, 3, 4].filter((i) => !seleccion.has(i) && i !== c.congelado).length;
    arena.lanzar.disabled = ocupado || c.descanso || (hay && (!c.relanzamientos || !sueltos));
    arena.atacar.disabled = arena.cubrir.disabled = ocupado || c.descanso || !hay;
    if (c.dormido) arena.cubrir.disabled = true;       // no hay golpe que parar
  }

  async function mandar(accion, cuerpo) {
    ocupado = true;
    if (arena.lanzar) habilitar();
    let r;
    try { r = await api("/api/jefes/" + accion, "POST", cuerpo || {}); }
    catch (e) { ocupado = false; mostrarError(e.message); if (arena.lanzar && D.carrera) habilitar(); return; }
    mostrarError("");
    const antes = D;
    if (accion === "empezar" || accion === "seguir") { D = r; ocupado = false; sonar(accion === "empezar" ? "fichas" : "brillo"); return Puertas.cruzar(pintar); }
    if (accion === "cobrar" || accion === "rendirse") { D = r; return terminar(antes); }
    const lanzado = r.sucesos.find((s) => s.tipo === "lanzar");
    if (lanzado) {
      D = r;
      sonar("dado");
      if (lanzado.cuales.length === 5) seleccion = new Set();
      actualizar(lanzado.cuales);
      await espera(900);
      ocupado = false;
      if (!seguirAqui()) return;
      if (D.carrera.combinacion.indice >= 5) sonar("hito");
      return habilitar();
    }
    await representar(r.sucesos, antes.carrera);
    D = r;
    ponerSaldo(r.saldo);
    if (!seguirAqui()) { ocupado = false; return; }
    if (r.fin) return terminar(antes);
    ocupado = false;
    actualizar([]);
    if (r.carrera.descanso) pintarDescanso(r.sucesos.find((s) => s.tipo === "vencido"));
  }

  /* ---------- lo que pasa en un turno ---------- */
  function temblar(px) { if (!reducir) arena.animate([0, 1, -0.9, 0.7, -0.5, 0.25, 0].map((q, i) => ({ transform: "translate(" + q * px + "px, " + (i % 2 ? -q : q) * px * 0.6 + "px)" })), { duration: 380 }); }
  function centro(n) { const a = arena.getBoundingClientRect(), b = n.getBoundingClientRect(); return [b.left + b.width / 2 - a.left, b.top + b.height / 2 - a.top]; }
  function cifra(nodo, texto, clase) {
    const [x, y0] = centro(nodo), y = nodo === arena.jefe ? y0 - nodo.getBoundingClientRect().height * 0.1 : y0 - 18, n = el("span", "jp-cifra " + (clase || ""), texto);
    n.style.left = x + "px"; n.style.top = y + "px";
    arena.appendChild(n);
    if (reducir) return setTimeout(() => n.remove(), 900);
    n.animate([{ transform: "translate(-50%, -50%) scale(.4)", opacity: 0 }, { transform: "translate(-50%, -90%) scale(1.25)", opacity: 1, offset: 0.16 }, { transform: "translate(-50%, -110%) scale(1)", opacity: 1, offset: 0.7 }, { transform: "translate(-50%, -190%)", opacity: 0 }], { duration: 1250, easing: "ease-out" }).onfinish = () => n.remove();
  }
  function estallido(nodo, n, color, fuerza) {
    const [x, y] = centro(nodo);
    chispear(arena, { escala: 1 }).soltar(n, () => { const a = entre(0, 6.28), q = entre(0.25, 1) * fuerza; return { x, y, vx: Math.cos(a) * q, vy: Math.sin(a) * q, g: 260, roce: 0.96, vida: entre(0.4, 1), r: entre(4, 10), color, tipo: "luz" }; });
  }
  async function orbe(desde, hasta, clase) {
    if (reducir) return;
    const [x1, y1] = centro(desde), [x2, y2] = centro(hasta), o = el("i", "jp-orbe " + (clase || ""));
    arena.appendChild(o);
    await o.animate([{ transform: "translate(" + x1 + "px, " + y1 + "px) scale(.3)" }, { transform: "translate(" + (x1 + (x2 - x1) * 0.1) + "px, " + (y1 - 26) + "px) scale(1.15)", offset: 0.35, easing: "cubic-bezier(.7, 0, .9, .5)" }, { transform: "translate(" + x2 + "px, " + y2 + "px) scale(1.5)" }], { duration: 420 }).finished.catch(() => {});
    o.remove();
  }
  function gesto(clase, ms) { const n = arena.jefe; n.classList.remove(clase); void n.getBoundingClientRect(); n.classList.add(clase); setTimeout(() => n.classList.remove(clase), ms); }

  async function representar(sucesos, c) {
    const a = arena, j = jefeDe(c);
    for (const s of sucesos) {
      if (!seguirAqui() || arena !== a) return;
      if (s.tipo === "golpe") {
        a.bandeja.classList.add("brilla");
        sonar("lanzarcana");
        await orbe(a.bandeja, a.jefe, s.critico ? "critico" : "");
        a.bandeja.classList.remove("brilla");
        sonar(s.monto >= 60 ? "explosion" : "parada");
        gesto("herido", 480);
        temblar(Math.min(12, 2 + s.monto / 9));
        estallido(a.jefe, Math.min(90, 14 + s.monto), s.critico ? [255, 110, 90] : [255, 214, 120], 180 + s.monto * 4);
        cifra(a.jefe, (s.critico ? "¡Crítico! " : "") + s.monto, s.critico ? "critico" : "");
        a.vidaJefe.poner(s.vidaJefe, c.vidaJefeMaxima);
        await espera(780);
      } else if (s.tipo === "escudo") {
        a.vidaMia.classList.add("cubierta");
        sonar("ficha");
        cifra(a.vidaMia, "Escudo " + s.monto, "escudo");
        await espera(520);
      } else if (s.tipo === "cura" || s.tipo === "fenix") {
        sonar(s.tipo === "fenix" ? "invocar" : "brillo");
        cifra(a.vidaMia, s.tipo === "fenix" ? "¡Renaces!" : "+" + s.monto, "cura");
        a.vidaMia.poner(s.vida, c.vidaMaxima);
        estallido(a.vidaMia, 24, s.tipo === "fenix" ? [255, 150, 70] : [130, 240, 160], 190);
        await espera(s.tipo === "fenix" ? 900 : 480);
      } else if (s.tipo === "curaJefe") {
        sonar("chapuzon");
        cifra(a.jefe, "+" + s.monto, "cura");
        a.vidaJefe.poner(s.vidaJefe, c.vidaJefeMaxima);
        await espera(520);
      } else if (s.tipo === "duerme") {
        cifra(a.jefe, "zzz", "sueno");
        await espera(560);
      } else if (s.tipo === "ataque") {
        gesto("ataca", 620);
        await espera(300);
        sonar(s.monto ? "casco" : "clavija", { fuerza: 1 });
        if (s.monto) { temblar(4 + s.monto / 5); const r = el("i", "jp-rojo"); a.appendChild(r); setTimeout(() => r.remove(), 420); }
        cifra(a.vidaMia, s.monto ? "−" + s.monto : "¡Parado!", s.monto ? "dano" : "escudo");
        a.vidaMia.poner(s.vida, c.vidaMaxima);
        a.vidaMia.classList.remove("cubierta");
        await espera(720);
      } else if (s.tipo === "espinas") {
        gesto("herido", 400);
        cifra(a.jefe, String(s.monto), "espinas");
        a.vidaJefe.poner(s.vidaJefe, c.vidaJefeMaxima);
        await espera(480);
      } else if (s.tipo === "furia") {
        a.classList.add("furia");
        sonar("rugido");
        temblar(14);
        cifra(a.jefe, "¡Se enfurece!", "critico");
        estallido(a.jefe, 90, [255, 80, 50], 520);
        await espera(1000);
      } else if (s.tipo === "vencido") {
        a.aviso.hidden = true;
        a.jefe.classList.add("vencido");
        sonar("explosion");
        for (let i = 0; i < 4; i++) { estallido(a.jefe, 46, i % 2 ? [255, 214, 120] : [255, 120, 110], 420); temblar(7); await espera(190); }
        sonar("ganar", { intensidad: j.id === "dragon" ? 3 : 2 });
        await espera(650);
      }
    }
  }

  /* ---------- entre jefe y jefe ---------- */
  function cartaJefe(j) { const c = el("span", "jp-carta"); c.appendChild(dibujarHanafuda(j.carta)); return c; }
  function pintarDescanso(vencido) {
    const c = D.carrera, j = jefeDe(c), sigue = D.jefes[c.indice + 1], a = arena;
    a.jefe.classList.add("vencido");
    const velo = el("div", "jp-velo"), caja = el("div", "jp-descanso");
    caja.appendChild(el("h2", null, "¡" + j.nombre + " derrotado!"));
    const cobrar = el("section", "jp-opcion cobrar"), seguir = el("section", "jp-opcion seguir");
    if (vencido && vencido.carta) { const n = el("div", "jp-nueva"); n.append(cartaJefe(j), el("p", null, "Ganas su carta. Es tuya aunque pierdas.")); cobrar.appendChild(n); }
    cobrar.append(el("h3", null, "Cobrar e irte"), el("strong", "jp-monto", num(c.botin)), el("p", null, extra(j) ? "chelines, " + extra(j) : "chelines"), boton("jp-cobrar", "Cobrar botín", () => { if (!ocupado) mandar("cobrar"); }));
    const ventajas = el("div", "jp-tres");
    c.ofertas.forEach((v, i) => {
      const b = boton("jp-ventaja", null, () => { if (!ocupado) mandar("seguir", { ventaja: v.id }); });
      b.dataset.id = v.id;
      b.append(icono(v.id), el("strong", null, v.nombre), el("span", null, v.texto));
      b.style.setProperty("--i", String(i));
      ventajas.appendChild(b);
    });
    const proximo = el("div", "jp-proximo"), letras = el("div");
    letras.append(el("strong", null, "Sigue: " + sigue.nombre), el("span", null, sigue.regla), el("span", "jp-paga", "Paga " + num((c.entrada * sigue.pago) / 100) + (extra(sigue) ? ", " + extra(sigue) : "") + (sigue.tieneCarta ? "" : " y su carta")));
    proximo.append(ArteJefes.dibujar(sigue.id), letras);
    seguir.append(el("h3", null, "O seguir: elige una ventaja"), proximo, ventajas);
    caja.append(cobrar, seguir);
    velo.appendChild(caja);
    a.appendChild(velo);
    velo.querySelector(".jp-cobrar").focus({ preventScroll: true });
  }

  const ICONOS = {                                     // un dibujo por ventaja, en 48 × 48
    corazon: "M24 42 C4 28 6 10 16 9 C21 9 24 13 24 17 C24 13 27 9 32 9 C42 10 44 28 24 42 Z", muneca: "M38 24 A14 14 0 1 1 31 12 L28 6 L42 10 L36 22 L33 16 A9 9 0 1 0 33 24 Z",
    fuerza: "M10 20 h7 v-7 h6 v5 h3 v-6 h6 v6 h3 v-3 h5 v16 c0 8 -6 11 -14 11 h-8 c-5 0 -8 -4 -8 -9 Z", critico: "M4 24 Q24 4 44 24 Q24 44 4 24 Z M24 15 a9 9 0 1 0 .1 0 Z", espinas: "M24 3 L29 16 L42 10 L35 22 L46 28 L33 30 L36 43 L24 35 L12 43 L15 30 L2 28 L13 22 L6 10 L19 16 Z",
    sangre: "M12 8 H36 C36 22 32 28 26 29 V37 H34 V42 H14 V37 H22 V29 C16 28 12 22 12 8 Z", escamas: "M24 4 L41 10 V23 C41 34 33 41 24 45 C15 41 7 34 7 23 V10 Z", seises: "M9 9 H39 V39 H9 Z M16 13 a3.500 3.500 0 1 0 .1 0 Z M32 13 a3.500 3.500 0 1 0 .1 0 Z M16 20.500 a3.500 3.500 0 1 0 .1 0 Z M32 20.500 a3.500 3.500 0 1 0 .1 0 Z M16 28 a3.500 3.500 0 1 0 .1 0 Z M32 28 a3.500 3.500 0 1 0 .1 0 Z",
    escalera: "M5 42 V33 H14 V25 H23 V17 H32 V9 H43 V42 Z", pares: "M5 13 H23 V31 H5 Z M26 19 H44 V37 H26 Z", fenix: "M24 45 C10 38 8 24 16 14 C17 20 20 22 22 21 C20 13 24 6 31 3 C29 11 34 14 37 20 C41 30 36 41 24 45 Z",
  };
  function icono(id) { const s = svg("svg", { viewBox: "0 0 48 48", class: "jp-icono", "aria-hidden": "true" }); s.appendChild(svg("path", { d: ICONOS[id], "fill-rule": "evenodd" })); return s; }

  /* ---------- el final ---------- */
  function terminar(antes) {
    const f = D.fin, j = D.jefes.find((x) => x.id === f.jefe);
    ocupado = false;
    ponerSaldo(D.saldo);
    if (!seguirAqui()) return;
    arena.querySelectorAll(".jp-velo").forEach((x) => x.remove());
    const velo = el("div", "jp-velo"), caja = el("div", "jp-final" + (f.cobra ? " gana" : ""));
    if (f.cobra) {
      caja.append(el("h2", null, f.completa ? "¡Venciste a los cinco jefes!" : "Te llevas el botín"), el("strong", "jp-monto", "+" + num(f.monto)), el("p", null, "chelines por una entrada de " + num(f.entrada)));
      if (f.cofres) caja.appendChild(el("p", "jp-suma", f.cofres > 1 ? f.cofres + " cofres te esperan en el panel de la calle." : "Un cofre te espera en el panel de la calle."));
      const cartas = el("div", "jp-cartas"), nuevaJefe = D.sucesos.find((s) => s.tipo === "vencido" && s.carta);
      if (nuevaJefe) { const x = el("figure", "es-nueva"); x.append(cartaJefe(j), el("figcaption", null, "Carta de " + j.nombre)); cartas.appendChild(x); }
      f.cartas.forEach((k) => { const x = el("figure", k.nueva ? "es-nueva" : ""), c = el("span", "jp-carta"); c.appendChild(dibujarHanafuda(k.id)); x.append(c, el("figcaption", null, k.nombre + (k.nueva ? "" : " (repetida, +" + num(k.devuelve) + ")"))); cartas.appendChild(x); });
      if (cartas.children.length) caja.appendChild(cartas);
      sonar("monedas");
      if (!reducir || f.completa) mostrarPremio(f.monto, f.entrada, { nivel: f.completa ? 3 : f.monto >= f.entrada * 3 ? 2 : 1, titulo: f.completa ? "¡Carrera completa!" : "¡Botín cobrado!" });
    } else {
      sonar("perder");
      caja.append(el("h2", null, antes.carrera && D.sucesos.length ? j.nombre + " te ha derrotado" : "Dejaste la carrera"), el("p", null, f.vencidos ? "Venciste a " + f.vencidos + (f.vencidos > 1 ? " jefes" : " jefe") + ", pero pierdes el botín de " + num(f.perdido) + " chelines." : "Pierdes la entrada de " + num(f.entrada) + " chelines."), el("p", "jp-suma", "Las cartas de jefe y la experiencia que ganaste se quedan contigo."));
      arena.classList.add("derrota");
    }
    const pie = el("div", "jp-pie");
    pie.append(boton("jp-otra", "Otra carrera", async () => { try { D = await api("/api/jefes"); } catch (e) { return mostrarError(e.message); } pintar(); }), boton("secundario", "Volver a la calle", () => Puertas.cruzar(() => irA("lobby"))));
    caja.appendChild(pie);
    velo.appendChild(caja);
    arena.appendChild(velo);
    revisarLogros(true);
  }

  return { abrir, boton: botonPanel, portal, refrescar };
})();
