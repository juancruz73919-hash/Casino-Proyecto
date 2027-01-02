"use strict";
/*
  La ayuda del casino: el botón "?" de la barra y el recorrido del zorro.
    - En una mesa, "?" abre sus reglas: cómo se juega, cuánto paga y con qué probabilidad.
    - Fuera de las mesas abre la ayuda general, con acceso a las reglas de todos los juegos y al recorrido.
    - El recorrido sale solo la primera vez que alguien entra con una partida sin empezar.
  'vuelve' es lo que devuelve cada juego de media por cada 100 apostados. Lo comprueba RetornoDeLosJuegosTest.java:
  si cambias los premios de un juego en Java, cambia también sus números aquí.
*/
const REGLAS = {
  blackjack: {
    pasos: ["Recibes dos cartas y el zorro otras dos, una tapada.", "Pide cartas para acercarte a 21. Las figuras valen 10 y el as, 11 o 1.", "Si te pasas de 21, pierdes. Si te plantas, el zorro pide hasta llegar a 17 y gana quien más se acerque."],
    pagos: [["Blackjack: as y una carta de 10", "×2,5", "4,6 %"], ["Le ganas al zorro", "×2", "38 %"], ["Empate", "×1", "8,6 %"]],
    vuelve: 97, nota: "siguiendo mi consejo. Si pides siempre hasta 17, vuelven 94.",
    consejo: "Si enseño de 2 a 6, plántate desde 13. Si enseño algo más alto, pide hasta llegar a 17.",
  },
  dados: {
    pasos: ["Pon tus fichas y lanza.", "Tú tiras dos dados y la casa otros dos.", "Gana la suma más alta."],
    pagos: [["Sumas más que la casa", "×2", "44,4 %"], ["Empate", "×1", "11,3 %"], ["Sumas menos", "nada", "44,4 %"]],
    vuelve: 100,
    consejo: "Es el juego más justo de la calle. La casa no se queda nada.",
  },
  tragamonedas: {
    pasos: ["Pon tus fichas y tira de la palanca.", "Giran tres carretes.", "Tres figuras iguales pagan según la figura. Con dos cerezas recuperas lo apostado."],
    pagos: [["Tres sietes", "×100", "1 de 1.728"], ["Tres estrellas", "×40", "1 de 1.728"], ["Tres campanas", "×15", "0,5 %"], ["Tres limones", "×8", "1,6 %"], ["Tres cerezas", "×5", "7,2 %"], ["Dos cerezas", "×1", "30,4 %"]],
    vuelve: 94,
    consejo: "Las cerezas salen mucho. Con ellas aguantas mientras buscas los sietes.",
  },
  ruleta: {
    pasos: ["Pon tus fichas y gira la rueda.", "Tiene 20 casillas y todas salen igual de fácil.", "La casilla dice qué parte de tu apuesta recibes."],
    pagos: [["×3", "×3", "5 %"], ["×2", "×2", "5 %"], ["+25 %", "×1,25", "10 %"], ["Igual", "×1", "20 %"], ["−10 %", "×0,9", "20 %"], ["−20 %", "×0,8", "15 %"], ["−50 %", "×0,5", "15 %"], ["−100 %", "nada", "10 %"]],
    vuelve: 95,
    consejo: "Casi nunca lo pierdes todo. Buena para subir de nivel sin sustos.",
  },
  carreras: {
    pasos: ["Pon tus fichas y elige un caballo por su color.", "Los cuatro corren con la misma suerte.", "Si el tuyo llega primero, cobras."],
    pagos: [["Gana tu caballo", "×3,8", "25 %"], ["Gana otro", "nada", "75 %"]],
    vuelve: 95,
    consejo: "No hay favorito: el que ganó la última carrera no tiene ni más ni menos suerte en la siguiente.",
  },
  ruleta_europea: {
    pasos: ["Pon tus fichas y elige una casilla del tapete.", "Gira la rueda: la bola cae en un número del 0 al 36.", "Si tu casilla incluye ese número, cobras. El 0 solo paga a quien apostó al 0."],
    pagos: [["Un número", "×36", "2,7 %"], ["Docena o columna", "×3", "32,4 %"], ["Rojo, negro, par, impar, 1 a 18 o 19 a 36", "×2", "48,6 %"]],
    vuelve: 97,
    consejo: "Todas las casillas devuelven lo mismo. Solo cambia el susto.",
  },
  crash: {
    pasos: ["Pon tus fichas y el cohete despega.", "El multiplicador sube cada vez más rápido.", "Retírate antes de que explote y cobras tu apuesta por ese número. Si explota antes, la pierdes."],
    pagos: [["Llega a ×1,5", "×1,5", "64 %"], ["Llega a ×2", "×2", "48 %"], ["Llega a ×5", "×5", "19,2 %"], ["Llega a ×10", "×10", "9,6 %"], ["Llega a ×50", "×50", "1,9 %"]],
    vuelve: 96,
    consejo: "Decide cuándo saltar antes de despegar. En el aire todos nos volvemos avariciosos.",
  },
  raspa: {
    pasos: ["Elige un cartón: Papel, Plata u Oro.", "Raspa las nueve casillas con el mouse o con el dedo.", "Tres figuras iguales dan el premio de esa figura."],
    cabeza: ["Cartón", "Máximo", "Con premio"],
    pagos: [["Papel, 500 chelines", "×50", "28,8 %"], ["Plata, 1.000 chelines", "×100", "26,2 %"], ["Oro, 1.500 chelines", "×250", "24,8 %"]],
    vuelve: 96, nota: "con el cartón Oro. Con Plata vuelven 93 y con Papel, 90.",
    consejo: "Cuanto más caro el cartón, mejor paga. El trío de tréboles siempre da ×2.",
  },
  torre: {
    pasos: ["Pon tus fichas y elige Normal o Difícil.", "En cada piso abre una de las tres puertas. Detrás de alguna duerme un dragón.", "Cada piso sube el premio. Cobra cuando quieras: si despiertas a un dragón, lo pierdes todo."],
    cabeza: ["Modo", "Premio", "Subir un piso"],
    pagos: [["Normal: 1 dragón, 8 pisos", "×1,44 a ×24,60", "66,7 %"], ["Difícil: 2 dragones, 5 pisos", "×2,88 a ×233,28", "33,3 %"]],
    vuelve: 96,
    consejo: "Da igual en qué piso cobres: la cuenta sale siempre igual. Manda tu valor.",
  },
  pesca: {
    pasos: ["Pon tus fichas y lanza el anzuelo.", "Pica algo al azar: cuanto más raro, más paga.", "Cada especie nueva se queda en tu acuario."],
    pagos: [["Dragón del estanque", "×100", "0,15 %"], ["Koi dorado o platino", "×15", "1,2 %"], ["Koi kohaku o tancho", "×3", "7 %"], ["Koi naranja o limón", "×1,5", "18 %"], ["Carpa gris o azul", "×0,4", "35 %"], ["Bota vieja", "nada", "38,7 %"]],
    vuelve: 95,
    consejo: "Dicen que hay un dragón en el fondo. Yo lo he visto una vez.",
  },
};

const Ayuda = (() => {
  const TEMAS_AYUDA = [
    ["Nivel", "Cada partida da experiencia, ganes o pierdas. Al subir, tus ganancias se multiplican más y puedes apostar más."],
    ["Racha caliente", "Desde dos victorias seguidas cobras un extra que crece con cada una."],
    ["Modo fiebre", "La barra se llena jugando y se enciende sola. Mientras dura, ganas el doble."],
    ["Cofres", "Uno cada diez partidas. Pueden ser R, SR o SSR, y cuanto más raros, mejor premio."],
    ["Cartas en la mano", "Consigue cartas en el gacha y lleva hasta tres. Cada una da su bono mientras juegas."],
    ["Doble o nada", "Después de ganar puedes arriesgar el premio a rojo o negro. Siempre puedes quedártelo."],
    ["Si te quedas sin chelines", "Con menos de 500 tienes cartones gratis para volver a empezar."],
  ];

  function icono() {
    const s = svg("svg", { viewBox: "0 0 24 24", class: "icono-sonido", "aria-hidden": "true" });
    s.append(svg("path", { d: "M8 9 C8 5.500 10 4 12.300 4 C15 4 16.800 5.700 16.800 8 C16.800 11 12.500 11.200 12.300 14.800", class: "ic-linea" }), svg("circle", { cx: 12.3, cy: 19, r: 1.7, class: "ic-relleno" }));
    return s;
  }

  function preparar() {
    const b = Recompensas.boton("sonido-btn ayuda-btn", "", () => { sonar("tic"); if (!$("mesa").hidden && sesion.juego) reglas(sesion.juego); else general(); });
    b.appendChild(icono());
    b.title = "Ayuda y reglas";
    b.setAttribute("aria-label", "Ayuda y reglas");
    const caja = document.querySelector("#barra .sonido-controles");
    if (caja) caja.prepend(b);
  }

  function zorroDice(texto) {
    const z = el("div", "ay-zorro"), busto = Zorro.busto();
    z.append(busto, el("p", null, texto));
    setTimeout(() => Zorro.animo(busto, "guino", 1600), 700);
    return z;
  }

  /* ---------- las reglas de una mesa ---------- */
  function reglas(juego, volver) {
    const r = REGLAS[juego.id], c = Recompensas.ventana(juego.nombre, "ay-reglas");
    if (!r) { c.appendChild(el("p", null, "Esta mesa todavía no tiene reglas escritas.")); return; }
    const izq = el("div"), der = el("div"), pasos = el("ol", "ay-pasos");
    r.pasos.forEach((p) => pasos.appendChild(el("li", null, p)));
    izq.append(pasos, zorroDice(r.consejo));
    const tabla = el("table", "ay-pagos"), fila = (celdas, tipo) => { const tr = el("tr"); celdas.forEach((t) => tr.appendChild(el(tipo, null, t))); return tr; };
    const cabeza = el("thead"), cuerpo = el("tbody");
    cabeza.appendChild(fila(r.cabeza || ["Si pasa esto", "Recibes", "Probabilidad"], "th"));
    r.pagos.forEach((p) => cuerpo.appendChild(fila(p, "td")));
    tabla.append(cabeza, cuerpo);
    const medida = el("div", "ay-vuelve"), barra = el("i");
    barra.style.width = r.vuelve + "%";
    medida.append(el("strong", null, "De cada 100 chelines que apuestas vuelven " + r.vuelve + " de media" + (r.nota ? "" : ".")), el("span", "ay-via"));
    medida.lastChild.appendChild(barra);
    if (r.nota) medida.appendChild(el("span", null, "Eso es " + r.nota));
    der.append(tabla, el("p", "ay-nota", "Lo que recibes incluye lo que apostaste. Tu nivel, la racha, la fiebre y tus cartas se pagan aparte."), medida);
    c.append(izq, der);
    if (volver) c.parentNode.insertBefore(Recompensas.boton("secundario ay-volver", "← Volver a la ayuda", general), c);
  }

  /* ---------- la ayuda general ---------- */
  function general() {
    const c = Recompensas.ventana("Ayuda", "ay-general");
    const arriba = zorroDice("Soy el zorro de la casa. ¿Te enseño el casino o buscas las reglas?");
    arriba.appendChild(Recompensas.boton("", "Hacer el recorrido", () => { Recompensas.cerrarVentana(); if ($("lobby").hidden) irA("lobby"); setTimeout(recorrer, 350); }));
    const juegos = el("div", "ay-juegos");
    sesion.juegos.forEach((j) => juegos.appendChild(Recompensas.boton("secundario", j.nombre, () => { sonar("tic"); reglas(j, true); })));
    const temas = el("dl", "ay-temas");
    TEMAS_AYUDA.forEach(([t, d]) => { const caja = el("div"); caja.append(el("dt", null, t), el("dd", null, d)); temas.appendChild(caja); });
    c.append(arriba, el("h3", null, "Reglas de cada mesa"), juegos, el("h3", null, "Cómo avanzas"), temas, el("p", "ay-version", "Casino Virtual " + VERSION_FRONTEND));
  }

  /* ---------- el recorrido: un foco sobre cada cosa y el zorro explicándola ---------- */
  const PASOS = [
    { dice: "¡Bienvenido! Soy el zorro de la casa. En un minuto te enseño cómo va todo.", animo: "feliz" },
    { en: ".saldo-caja", dice: "Estos son tus chelines. Son de mentira, así que puedes perderlos sin miedo." },
    { en: "#hud", dice: "Aquí ves tu nivel, la racha, el próximo cofre y la fiebre. Casi todo se llena jugando, aunque pierdas." },
    { en: "#gacha-barra", dice: "En el gacha consigues cartas. Lleva tres en la mano y te darán ventajas en las mesas." },
    { en: "[data-juego=dados]", dice: "Cada puesto de la calle es una mesa. Empecemos por los dados: son los más fáciles.", boton: "Ir a los dados", alSeguir: () => document.querySelector("[data-juego=dados]").click(), espera: 1100 },
    { en: "#fichas", dice: "Toca una ficha para apostarla. Tócala más veces para apostar más, o escribe la cantidad exacta aquí debajo." },
    { en: "#jugar", dice: "Y con este botón se juega. Si tu suma gana a la mía, recibes el doble." },
    { en: ".ayuda-btn", dice: "¿Dudas? Este botón tiene las reglas y los pagos de la mesa en la que estés.", animo: "guino", boton: "¡A jugar!" },
  ];
  let enMarcha = false;

  function recorrer() {
    if (enMarcha || $("lobby").hidden) return;
    enMarcha = true;
    try { localStorage.setItem("casino.recorrido", "1"); } catch (e) { /* sin memoria: volverá a salir */ }
    const capa = el("div", "ay-recorrido"), foco = el("div", "ay-foco"), globo = el("div", "ay-globo"), busto = Zorro.busto(), antes = document.activeElement;
    globo.setAttribute("role", "dialog");
    globo.setAttribute("aria-modal", "true");
    globo.setAttribute("aria-label", "Recorrido por el casino");
    const texto = el("p"), cuenta = el("span", "ay-cuenta"), pie = el("div", "ay-pie");
    texto.setAttribute("aria-live", "polite");
    const salir = Recompensas.boton("secundario", "Saltar", terminar), seguir = Recompensas.boton("", "Siguiente", avanzar);
    pie.append(cuenta, salir, seguir);
    globo.append(busto, texto, pie);
    capa.append(foco, globo);
    document.body.appendChild(capa);
    let n = -1, marco = 0, ocupado = false;

    function colocar() {                                   // sigue al objetivo aunque la página se mueva
      const p = PASOS[n], nodo = p.en && document.querySelector(p.en), r = nodo && nodo.getBoundingClientRect(), g = globo.getBoundingClientRect(), W = innerWidth, H = innerHeight;
      if (!r || !r.width) {
        foco.style.cssText = "left:50%;top:50%;width:0;height:0";
        globo.style.transform = "translate(" + (W - g.width) / 2 + "px," + (H - g.height) / 2 + "px)";
      } else {
        const x0 = Math.max(4, r.left - 8), y0 = Math.max(4, r.top - 8), x1 = Math.min(W - 4, r.right + 8), y1 = Math.min(H - 4, r.bottom + 8);
        foco.style.cssText = "left:" + x0 + "px;top:" + y0 + "px;width:" + (x1 - x0) + "px;height:" + (y1 - y0) + "px";
        const x = Math.max(12, Math.min(W - g.width - 12, (x0 + x1) / 2 - g.width / 2));
        let y = y1 + 14;                                   // debajo; si no cabe, encima; si tampoco, pegado al borde con más sitio
        if (y + g.height > H - 10) y = y0 - g.height - 14;
        if (y < 10) y = y0 > H - y1 + 80 ? 10 : H - g.height - 10;
        globo.style.transform = "translate(" + x + "px," + y + "px)";
      }
      marco = requestAnimationFrame(colocar);
    }
    async function avanzar() {
      if (ocupado) return;
      const previo = PASOS[n];
      if (previo && previo.alSeguir) {
        ocupado = true;
        capa.classList.add("pausa");
        previo.alSeguir();
        await pausa(reducir ? 200 : previo.espera);
        ocupado = false;
        if (!capa.isConnected) return;
        capa.classList.remove("pausa");
      }
      if (++n >= PASOS.length) return terminar();
      const p = PASOS[n], nodo = p.en && document.querySelector(p.en);
      if (nodo) nodo.scrollIntoView({ block: "center", behavior: reducir ? "auto" : "smooth" });
      texto.textContent = p.dice;
      cuenta.textContent = n + 1 + " de " + PASOS.length;
      seguir.textContent = p.boton || "Siguiente";
      salir.hidden = n === PASOS.length - 1;
      sonar("tic");
      Zorro.animo(busto, p.animo || (n % 2 ? "feliz" : "guino"), 1500);
      if (!marco) colocar();
      capa.classList.add("lista");
      seguir.focus({ preventScroll: true });
    }
    const tecla = (e) => {
      if (e.key === "Escape") terminar();
      if (e.key === "Tab") { e.preventDefault(); (document.activeElement === seguir && !salir.hidden ? salir : seguir).focus({ preventScroll: true }); }
    };
    function terminar() {
      if (!enMarcha) return;
      enMarcha = false;
      cancelAnimationFrame(marco);
      document.removeEventListener("keydown", tecla);
      capa.remove();
      if (antes && antes.isConnected) antes.focus({ preventScroll: true });
    }
    document.addEventListener("keydown", tecla);
    avanzar();
  }

  // Solo con la partida sin empezar, y una única vez por navegador
  async function primeraVez() {
    try {
      if (localStorage.getItem("casino.recorrido")) return;
      const d = await api("/api/recompensas");
      if (d.nivel > 1 || d.xp > 0) return;
      await pausa(reducir ? 100 : 700);
      if (!$("lobby").hidden && !$("rc-ventana")) recorrer();
    } catch (e) { /* sin recorrido, el casino funciona igual */ }
  }

  return { preparar, primeraVez, recorrer, general, reglas };
})();
