"use strict";
/*
  Niveles, racha caliente, cofre, bote, ruleta diaria, raspa de rescate y doble o nada.
  El servidor decide todos los premios (/api/recompensas); aquí solo se muestran.
*/
const Recompensas = (() => {
  const RUTA = "/api/recompensas";
  const TEMAS = [
    { id: "", nombre: "Ciruela", nivel: 1 },
    { id: "tema-jade", nombre: "Jade", nivel: 3 },
    { id: "tema-medianoche", nombre: "Medianoche", nivel: 5 },
    { id: "tema-oro", nombre: "Oro", nivel: 8 },
  ];
  let datos = null, limiteCasino = Infinity, recibido = 0, reloj = null, cola = [], mostrando = false, turnoDoble = 0, finFiebre = 0, relojFiebre = null;

  const num = (n) => n.toLocaleString("es", MILES);
  const chel = (n) => num(n) + " " + unidad(n);
  const enviar = (accion, cuerpo) => api(RUTA + "/" + accion, "POST", cuerpo || {});

  function boton(clase, texto, alPulsar) {
    const b = el("button", clase, texto);
    b.type = "button";
    b.addEventListener("click", alPulsar);
    return b;
  }

  function barra(valor, total, clase) {
    const b = el("div", "rc-barra " + (clase || ""));
    b.setAttribute("role", "progressbar");
    b.setAttribute("aria-valuemin", "0");
    b.setAttribute("aria-valuemax", String(total));
    b.setAttribute("aria-valuenow", String(valor));
    const i = el("i");
    i.style.width = Math.min(100, (100 * valor) / total) + "%";
    b.appendChild(i);
    return b;
  }

  /* ---------- tema de la mesa (se desbloquea por nivel) ---------- */
  function temaGuardado() {
    try { return localStorage.getItem("casino.tema") || ""; } catch (e) { return ""; }
  }
  function aplicarTema(id) {
    const t = TEMAS.find((x) => x.id === id && datos && x.nivel <= datos.nivel) || TEMAS[0];
    TEMAS.forEach((x) => { if (x.id) document.body.classList.toggle(x.id, x.id === t.id); });
  }
  function elegirTema(id) {
    try { localStorage.setItem("casino.tema", id); } catch (e) { /* sin almacenamiento */ }
    aplicarTema(id);
  }

  /* ---------- el panel ---------- */
  function dibujar() {
    const hud = $("hud");
    if (!hud || !datos) return;
    hud.replaceChildren();

    const nivel = boton("rc-caja rc-nivel", "", abrirNiveles);
    nivel.appendChild(el("span", "rc-medalla", String(datos.nivel)));
    const info = el("span", "rc-info");
    info.appendChild(el("strong", null, "Nivel " + datos.nivel + ", " + datos.titulo));
    info.appendChild(barra(datos.xp, datos.xpSiguiente));
    info.appendChild(el("small", null, datos.xp + " / " + datos.xpSiguiente + " XP. Apuestas hasta " + num(Math.min(datos.apuestaMaxima, limiteCasino))));
    nivel.appendChild(info);
    hud.appendChild(nivel);

    const racha = el("div", "rc-caja rc-racha" + (datos.racha >= 3 ? " ardiendo" : datos.racha >= 2 ? " tibia" : ""));
    racha.appendChild(el("span", "rc-llama"));
    const r = el("span", "rc-info");
    r.appendChild(el("strong", null, datos.racha >= 2 ? "Racha de " + datos.racha : "Racha caliente"));
    r.appendChild(barra(Math.min(datos.racha, 5), 5, "fuego"));
    r.appendChild(el("small", null, datos.bonoRacha ? "+" + datos.bonoRacha + " % en lo que ganes" : "Gana 2 seguidas para encenderla"));
    racha.appendChild(r);
    hud.appendChild(racha);

    const cofre = boton("rc-caja rc-cofre" + (datos.cofres ? " listo" : ""), "", abrirCofre);
    cofre.disabled = !datos.cofres;
    cofre.appendChild(el("span", "rc-arca"));
    const c = el("span", "rc-info");
    c.appendChild(el("strong", null, datos.cofres ? (datos.cofres > 1 ? "Abrir cofre (" + datos.cofres + ")" : "Abrir cofre") : "Próximo cofre"));
    c.appendChild(barra(datos.rondasCofre, datos.rondasPorCofre));
    c.appendChild(el("small", null, datos.rondasCofre + " de " + datos.rondasPorCofre + " partidas"));
    cofre.appendChild(c);
    hud.appendChild(cofre);

    const bote = el("div", "rc-caja rc-bote");
    bote.appendChild(el("small", null, "Bote acumulado"));
    bote.appendChild(el("strong", "rc-bote-cifra", num(datos.bote)));
    bote.appendChild(el("small", null, "Más apuesta, más opciones"));

    const f = datos.fiebre, lista = f.carga >= 100 && !enFiebre();
    const fiebre = boton("rc-caja rc-fiebre" + (lista ? " listo" : ""), "", encenderFiebre);
    fiebre.disabled = !lista;
    const sello = el("span", "rc-sello", "熱");
    sello.lang = "ja";
    sello.setAttribute("aria-hidden", "true");
    fiebre.appendChild(sello);
    const fi = el("span", "rc-info");
    fi.appendChild(el("strong", null, enFiebre() ? "¡En fiebre!" : lista ? "¡Encender fiebre!" : "Modo fiebre"));
    fi.appendChild(barra(f.carga, 100, "fiebre"));
    fi.appendChild(el("small", null, "Ganancias ×2 por 60 s, hasta +" + num(f.tope)));
    fiebre.appendChild(fi);
    hud.append(fiebre, bote);

    const extras = el("div", "rc-extras");
    const diaria = boton("rc-diaria", datos.ruleta.disponible ? "Ruleta diaria gratis" : "Ruleta diaria: vuelve mañana", abrirRuleta);
    diaria.disabled = !datos.ruleta.disponible;
    extras.appendChild(diaria);
    const reto = Jefe.boton(datos.jefe);
    if (reto) extras.appendChild(reto);
    extras.appendChild(Misiones.boton());
    if (datos.saldo < datos.rescate.limite) extras.appendChild(botonRescate());
    hud.appendChild(extras);
    document.body.classList.toggle("rc-ardiendo", datos.racha >= 3);
    try { Sonido.intensidad(enFiebre() ? 3 : datos.racha >= 5 ? 2 : datos.racha >= 3 ? 1 : 0); } catch (e) { /* sin audio */ }
  }

  /* ---------- modo fiebre ---------- */
  function enFiebre() { return finFiebre > Date.now(); }

  function latirFiebre() {                      // la cuenta atrás; el que manda es el reloj del servidor
    const quedan = finFiebre - Date.now();
    let cartel = $("rc-fiebre-cartel");
    document.body.classList.toggle("rc-en-fiebre", quedan > 0);
    if (quedan <= 0) {
      clearInterval(relojFiebre);
      relojFiebre = null;
      if (cartel) { cartel.remove(); refrescar(); }
      return;
    }
    if (!cartel) {
      cartel = el("div", "rc-fiebre-cartel");
      cartel.id = "rc-fiebre-cartel";
      const jp = el("b", null, "フィーバー");
      jp.lang = "ja";
      cartel.append(jp, el("span", null, "¡Ganancias ×2!"), el("strong"), el("small"));
      $("hud").before(cartel);
    }
    const s = Math.ceil(quedan / 1000), cifra = cartel.querySelector("strong");
    if (cifra.textContent !== String(s)) {
      cifra.textContent = String(s);
      if (s <= 5) sonar("tic");
    }
    cartel.classList.toggle("final", s <= 10);
    cartel.querySelector("small").textContent = datos.fiebre.dado >= datos.fiebre.tope ? "Llegaste al máximo: +" + num(datos.fiebre.tope)
      : "+" + num(datos.fiebre.dado) + " de " + num(datos.fiebre.tope);
    if (!relojFiebre) relojFiebre = setInterval(latirFiebre, 200);
  }

  async function encenderFiebre() {
    try {
      await enviar("fiebre");
      sonar("fiebre");
      await refrescar();
      if (!reducir) { const lluvia = el("div", "recompensa"); document.body.appendChild(lluvia); lloverMonedas(lluvia, 30, 2400); setTimeout(() => lluvia.remove(), 3200); }
    } catch (e) { mostrarError(e.message); refrescar(); }
  }

  function segundosRescate() {
    return Math.max(0, datos.rescate.segundos - Math.floor((Date.now() - recibido) / 1000));
  }

  function botonRescate() {
    const b = boton("rc-rescate", "", abrirRescate);
    const pintar = () => {
      const s = datos ? segundosRescate() : 0;
      b.disabled = s > 0;
      b.textContent = s > 0 ? "Cartón gratis en " + Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0") : "Cartón de rescate gratis";
    };
    pintar();
    b.dataset.cuenta = "1";
    b.pintar = pintar;
    return b;
  }

  function guardar(nuevo) {
    datos = nuevo;
    recibido = Date.now();
    finFiebre = datos.fiebre.milisegundos > 0 ? recibido + datos.fiebre.milisegundos : 0;
    latirFiebre();
    Jefe.vestir(datos.jefe.puesta);
    if (sesion.jugadorBase && !sesion.jugadorBase.ilimitado) {
      const antes = sesion.jugadorBase.apuestaMaxima;
      const ahora = Math.min(limiteCasino, datos.apuestaMaxima);
      sesion.jugadorBase.apuestaMaxima = ahora;
      if (ahora !== antes && sesion.juego) { crearFichas(); $("monto").max = ahora; }
    }
    dibujar();
    aplicarTema(temaGuardado());
  }

  async function refrescar() {
    try { guardar(await api(RUTA)); } catch (e) { /* sin recompensas no se detiene el juego */ }
  }

  async function iniciar(jugador) {
    sesion.jugadorBase = jugador;
    limiteCasino = jugador.apuestaMaxima;
    await refrescar();
    if (!reloj) reloj = setInterval(() => document.querySelectorAll("[data-cuenta]").forEach((b) => b.pintar()), 1000);
  }

  /* ---------- ventanas ---------- */
  function cerrarVentana() {
    const v = $("rc-ventana");
    if (!v) return;
    document.removeEventListener("keydown", v.teclas);
    v.remove();
    refrescar().then(() => { if (datos) ponerSaldo(datos.saldo); });
  }

  function ventana(titulo, clase) {
    cerrarVentana();
    const velo = el("div", "rc-velo");
    velo.id = "rc-ventana";
    const caja = el("div", "rc-ventana " + (clase || ""));
    caja.setAttribute("role", "dialog");
    caja.setAttribute("aria-modal", "true");
    caja.setAttribute("aria-label", titulo);
    caja.appendChild(el("h2", null, titulo));
    const cuerpo = el("div", "rc-cuerpo");
    caja.appendChild(cuerpo);
    const cerrar = boton("secundario rc-cerrar", "Cerrar", cerrarVentana);
    caja.appendChild(cerrar);
    velo.appendChild(caja);
    velo.addEventListener("click", (e) => { if (e.target === velo) cerrarVentana(); });
    velo.teclas = (e) => { if (e.key === "Escape") cerrarVentana(); };
    document.addEventListener("keydown", velo.teclas);
    document.body.appendChild(velo);
    cerrar.focus();
    return cuerpo;
  }

  function abrirNiveles() {
    const c = ventana("Tu nivel");
    c.appendChild(el("p", null, "Cada partida da 20 XP, y 10 más si ganas. No importa cuánto apuestes. Al subir recibes chelines."));
    const lista = el("ul", "rc-lista");
    [["Nivel 1", "Apuestas hasta 1.000"], ["Nivel 2", "Apuestas hasta 2.000 y cartón Oro"], ["Nivel 3", "Mesa Jade"],
     ["Nivel 4", "Apuestas hasta 5.000"], ["Nivel 5", "Mesa Medianoche y primer reto del zorro"], ["Nivel 7", "Apuestas hasta 10.000"], ["Nivel 8", "Mesa Oro"]]
      .forEach(([n, premio]) => {
        const li = el("li", datos.nivel >= Number(n.split(" ")[1]) ? "hecho" : "");
        li.appendChild(el("strong", null, n));
        li.appendChild(el("span", null, premio));
        lista.appendChild(li);
      });
    c.appendChild(lista);
    c.appendChild(el("h3", null, "Color de la mesa"));
    const temas = el("div", "rc-temas");
    TEMAS.forEach((t) => {
      const b = boton("rc-tema " + t.id, datos.nivel >= t.nivel ? t.nombre : t.nombre + " (nivel " + t.nivel + ")", () => {
        elegirTema(t.id);
        temas.querySelectorAll("button").forEach((x) => x.classList.toggle("activo", x === b));
      });
      b.disabled = datos.nivel < t.nivel;
      if (t.id === temaGuardado()) b.classList.add("activo");
      temas.appendChild(b);
    });
    c.appendChild(temas);
    c.appendChild(el("h3", null, "Máscara del crupier"));
    c.appendChild(Jefe.selector(datos.jefe));
  }

  /* ---------- cofre ---------- */
  async function abrirCofre() {
    if (!datos || !datos.cofres) return;
    const c = ventana("Cofre de recompensa", "centrada");
    const arca = el("div", "rc-arca grande temblando");
    c.appendChild(arca);
    sonar("cofre");
    try {
      const [premio] = await Promise.all([enviar("cofre"), pausa(reducir ? 0 : 1100)]);
      if (!c.isConnected) return refrescar();
      arca.classList.remove("temblando");
      arca.classList.add("abierta");
      const botin = el("div", "rc-botin");
      if (premio.tipo === "carta") {
        botin.appendChild(cartaHanafuda(premio.carta, premio.rareza));
        botin.appendChild(el("strong", null, premio.nombre + " (" + premio.rareza + ")"));
        botin.appendChild(el("span", null, premio.nueva ? "Carta nueva para tu álbum" : "Repetida: recibes " + chel(premio.devuelve)));
      } else {
        botin.appendChild(el("strong", "rc-cifra", "+" + num(premio.monto)));
        botin.appendChild(el("span", null, unidad(premio.monto)));
        sonar("ganar", { intensidad: premio.monto >= 1500 ? 2 : 1 });
      }
      c.appendChild(botin);
      await refrescar();
      ponerSaldo(datos.saldo);
    } catch (e) { mostrarError(e.message); cerrarVentana(); }
  }

  /* ---------- ruleta diaria ---------- */
  function abrirRuleta() {
    if (!datos || !datos.ruleta.disponible) return;
    const c = ventana("Ruleta diaria", "centrada");
    const premios = datos.ruleta.premios, paso = 360 / premios.length;
    c.appendChild(el("p", null, "Día " + datos.ruleta.dia + " seguido: premios al " + datos.ruleta.porcentaje + " %."));
    const marco = el("div", "rc-rueda-marco");
    const rueda = el("div", "rc-rueda");
    premios.forEach((p, i) => {
      const s = el("span", null, num(Math.floor(p * datos.ruleta.porcentaje / 100)));
      s.style.transform = "rotate(" + (i * paso + paso / 2) + "deg)";
      rueda.appendChild(s);
    });
    marco.appendChild(rueda);
    marco.appendChild(el("i", "rc-puntero"));
    c.appendChild(marco);
    const salida = el("p", "rc-salida");
    salida.setAttribute("role", "status");
    const girar = boton("rc-girar", "Girar", async () => {
      girar.disabled = true;
      try {
        const r = await enviar("ruleta");
        const angulo = 360 * 6 - (r.indice * paso + paso / 2);
        const dur = reducir ? 0 : 4800;
        if (dur) {
          rueda.animate([{ transform: "rotate(0deg)" }, { transform: "rotate(" + angulo + "deg)" }],
            { duration: dur, easing: "cubic-bezier(.12, .7, .12, 1)" });
          const tic = setInterval(() => sonar("tic"), 140);
          setTimeout(() => clearInterval(tic), dur - 900);
        }
        rueda.style.transform = "rotate(" + angulo + "deg)";
        await pausa(dur);
        salida.textContent = "+" + chel(r.monto);
        sonar("ganar", { intensidad: r.monto >= 1000 ? 2 : 1 });
        await refrescar();
        ponerSaldo(datos.saldo);
      } catch (e) { mostrarError(e.message); cerrarVentana(); }
    });
    c.appendChild(girar);
    c.appendChild(salida);
  }

  /* ---------- raspa de rescate ---------- */
  function abrirRescate() {
    if (!datos) return;
    if (datos.saldo >= datos.rescate.limite) return mostrarError("El cartón de rescate es para cuando tienes menos de " + datos.rescate.limite + " chelines.");
    if (segundosRescate() > 0) return mostrarError("El cartón de rescate aún se está recargando.");
    const c = ventana("Cartón de rescate", "centrada");
    c.appendChild(el("p", null, "Siempre tiene premio. Ráscalo con el mouse o el dedo."));
    const carton = el("div", "rc-carton");
    const premio = el("div", "rc-premio", "…");
    const lienzo = el("canvas", "rc-latex");
    lienzo.width = 300;
    lienzo.height = 160;
    carton.appendChild(premio);
    carton.appendChild(lienzo);
    c.appendChild(carton);
    const g = lienzo.getContext("2d");
    const brillo = g.createLinearGradient(0, 0, 300, 160);
    brillo.addColorStop(0, "#b98a35");
    brillo.addColorStop(0.5, "#f8e8b6");
    brillo.addColorStop(1, "#a87a2a");
    g.fillStyle = brillo;
    g.fillRect(0, 0, 300, 160);
    g.fillStyle = "#3a2410";
    g.font = "700 24px serif";
    g.textAlign = "center";
    g.fillText("RASCA AQUÍ", 150, 88);

    let pedido = null, hecho = false, abajo = false, trazos = 0;
    const revelar = async () => {
      if (hecho || !pedido) return;
      hecho = true;
      lienzo.classList.add("fuera");
      const r = await pedido;
      if (!r) return;
      sonar("ganar", { intensidad: r.monto >= 1000 ? 3 : 1 });
      await refrescar();
      ponerSaldo(datos.saldo);
    };
    const rascar = (ev) => {
      if (!abajo || hecho) return;
      if (!pedido) {                                  // el premio se pide al primer trazo
        pedido = enviar("rescate").then((r) => { premio.textContent = "+" + chel(r.monto); return r; })
          .catch((e) => { mostrarError(e.message); cerrarVentana(); return null; });
      }
      const caja = lienzo.getBoundingClientRect();
      g.globalCompositeOperation = "destination-out";
      g.beginPath();
      g.arc((ev.clientX - caja.left) * 300 / caja.width, (ev.clientY - caja.top) * 160 / caja.height, 22, 0, 7);
      g.fill();
      if (++trazos % 4 === 0) sonar("raspar");
      if (trazos % 10 === 0) {                        // ¿ya se ve lo suficiente?
        const px = g.getImageData(0, 0, 300, 160).data;
        let libres = 0;
        for (let i = 3; i < px.length; i += 64) if (px[i] === 0) libres++;
        if (libres / (px.length / 64) > 0.45) revelar();
      }
    };
    lienzo.addEventListener("pointerdown", (ev) => { abajo = true; lienzo.setPointerCapture(ev.pointerId); rascar(ev); });
    lienzo.addEventListener("pointermove", rascar);
    lienzo.addEventListener("pointerup", () => { abajo = false; });
    c.appendChild(boton("rc-revelar", "Revelar", () => { abajo = true; rascar({ clientX: -99, clientY: -99 }); abajo = false; revelar(); }));
  }

  /* ---------- doble o nada ---------- */
  function ocultarDoble() {
    turnoDoble++;
    const p = $("rc-doble");
    if (p) p.remove();
  }

  function mostrarDoble() {
    ocultarDoble();
    const ancla = $("resultado");
    if (!datos || !datos.doble || !ancla || $("mesa").hidden) return;
    const turno = turnoDoble;
    const oferta = datos.doble;
    const panel = el("div", "rc-doble");
    panel.id = "rc-doble";
    panel.appendChild(el("h3", null, "Doble o nada"));
    const carta = el("div", "rc-naipe", "?");
    const texto = el("p", null, "Arriesga " + chel(oferta.monto) + ". Si aciertas el color, recibes " + chel(oferta.monto * 2) + ".");
    texto.setAttribute("role", "status");
    const botones = el("div", "rc-doble-botones");
    const elegir = async (color) => {
      botones.querySelectorAll("button").forEach((b) => (b.disabled = true));
      try {
        const r = await enviar("doble", { color });
        sonar("carta");
        carta.classList.add("volteando");
        await pausa(reducir ? 0 : 700);
        if (turno !== turnoDoble) return refrescar();
        carta.classList.remove("volteando");
        carta.classList.add(r.carta);
        carta.textContent = r.carta === "rojo" ? "♥" : "♠";
        await refrescar();
        if (turno !== turnoDoble) return;
        ponerSaldo(datos.saldo);
        if (r.acerto) {
          texto.textContent = "¡Salió " + r.carta + "! Ahora tienes " + chel(r.premio) + " en juego.";
          mostrarPremio(r.premio, r.apostado);
          sonar("ganar", { intensidad: r.premio >= 5000 ? 3 : 2 });
          mostrarPila(r.premio, "Premio", "gana", "todo");
          await pausa(reducir ? 400 : 1600);
          if (turno === turnoDoble) mostrarDoble();
        } else {
          texto.textContent = "Salió " + r.carta + ". Perdiste " + chel(r.apostado) + ".";
          sonar("perder");
          mostrarPila(r.apostado, "Perdido", "pierde");
          botones.remove();
        }
      } catch (e) { mostrarError(e.message); ocultarDoble(); refrescar(); }
    };
    botones.appendChild(boton("rc-rojo", "♥ Rojo", () => elegir("rojo")));
    botones.appendChild(boton("rc-negro", "♠ Negro", () => elegir("negro")));
    botones.appendChild(boton("secundario", "Me lo quedo", () => {
      ocultarDoble();
      enviar("plantar").catch(() => {});
    }));
    panel.appendChild(carta);
    panel.appendChild(texto);
    panel.appendChild(botones);
    ancla.after(panel);
    setTimeout(() => { if (panel.isConnected) asomar(panel, true); }, 400);   // cuando termina de aparecer
  }

  /* ---------- fanfarrias ---------- */
  function siguiente() {
    if (mostrando || !cola.length) return;
    mostrando = true;
    const n = cola.shift();
    let titulo, cifra, detalle, clase = "rc-fanfarria " + n.tipo;
    if (n.tipo === "nivel") {
      titulo = "¡Subiste a nivel " + n.nivel + "!";
      cifra = "+" + num(n.monto);
      const tema = TEMAS.find((t) => t.nivel === n.nivel);
      detalle = [n.titulo, n.nuevoLimite ? "apuestas hasta " + num(Math.min(n.nuevoLimite, limiteCasino)) : "", tema ? "mesa " + tema.nombre + " desbloqueada" : "", n.jefe ? "el zorro acepta tu reto" : ""]
        .filter(Boolean).join(". ");
      sonar("nivel");
    } else if (n.tipo === "bote") {
      titulo = "¡Te llevaste el bote!";
      cifra = "+" + num(n.monto);
      detalle = "El bote vuelve a empezar";
      sonar("nivel");
      sonar("ganar", { intensidad: 3 });
    } else if (n.tipo === "fiebre") {
      titulo = "Fiebre ×2";
      cifra = "+" + num(n.monto);
      detalle = "Ganancia doblada";
      sonar("racha");
    } else if (n.tipo === "fiebreLista") {
      titulo = "¡Fiebre lista!";
      cifra = "";
      detalle = "Enciéndela en el panel de arriba";
      sonar("fiebre");
    } else if (n.tipo === "mision") {
      titulo = "¡Misión cumplida!";
      cifra = "";
      detalle = n.texto;
      sonar("cofre");
    } else if (n.tipo === "racha") {
      titulo = "Racha de " + n.racha;
      cifra = "+" + num(n.monto);
      detalle = "Bono del " + n.porcentaje + " %";
      sonar("racha");
    } else {
      titulo = "¡Cofre listo!";
      cifra = "";
      detalle = "Ábrelo en el panel de arriba";
      sonar("cofre");
    }
    const grande = n.tipo === "nivel" || n.tipo === "bote";
    const caja = el("div", clase + (grande ? " grande" : ""));
    caja.setAttribute("role", "status");
    caja.appendChild(el("strong", "rc-f-titulo", titulo));
    if (cifra) caja.appendChild(el("span", "rc-f-cifra", cifra));
    caja.appendChild(el("span", null, detalle));
    document.body.appendChild(caja);
    if (grande && !reducir) lloverMonedas(caja, 40, 3000);
    setTimeout(() => {
      caja.classList.add("fuera");
      setTimeout(() => { caja.remove(); mostrando = false; siguiente(); }, 300);
    }, grande ? 2800 : enFiebre() ? 900 : 1600);
  }

  async function trasRonda(res, apostado) {
    const turno = sesion.turno;
    await pausa(!reducir && res.montoPago > apostado ? 1400 : 300);
    await refrescar();
    if (res.montoPago > apostado && turno === sesion.turno) mostrarDoble();
    try {
      const r = await enviar("novedades");
      cola.push(...r.novedades);
      const espera = !reducir && res.montoPago > apostado ? 1800 : 0;   // que primero se vea el premio
      setTimeout(siguiente, espera);
    } catch (e) { /* sin novedades */ }
  }

  function anunciar(n) { cola.push(n); siguiente(); }

  return { boton, ventana, cerrarVentana, barra, anunciar, limites: () => (datos ? datos.limites : []),
           enFiebre, mostrarSaldo: () => datos && ponerSaldo(datos.saldo),
           iniciar, refrescar, trasRonda, ocultarDoble, abrirRescate, botonRescate: () => (datos && datos.saldo < datos.rescate.limite ? botonRescate() : null) };
})();
