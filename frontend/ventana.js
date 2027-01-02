"use strict";
/*
  Lo que solo hace falta cuando el casino se abre como programa (Casino.exe, que añade ?app=1 a la dirección):
    - Avisa al servidor de que la ventana sigue abierta, para que se apague al cerrarla (Presencia.java).
    - Pantalla completa. Edge ya se abre así; si no lo hizo, se pide con el primer clic.
    - El botón de apagado, porque a pantalla completa no se ve la X de Windows.
  En un navegador normal no hace nada.
*/
const Ventana = (() => {
  const esApp = new URLSearchParams(location.search).has("app");
  let estuvoLlena = false;

  const llena = () => innerHeight >= screen.height - 2 && innerWidth >= screen.width - 2;

  // Solo si nunca llegó a estarlo: quien sale a propósito con F11 no vuelve a entrar sin querer
  function llenarPantalla() {
    if (llena() || document.fullscreenElement) { estuvoLlena = true; return; }
    if (estuvoLlena || !document.documentElement.requestFullscreen) return;
    estuvoLlena = true;
    document.documentElement.requestFullscreen({ navigationUI: "hide" })
      .then(() => navigator.keyboard && navigator.keyboard.lock && navigator.keyboard.lock(["Escape"]))   // Escape es del juego
      .catch(() => { estuvoLlena = false; });
  }

  function boton(clase) {
    const b = el("button", "apagar" + clase), s = svg("svg", { viewBox: "0 0 24 24", "aria-hidden": "true" });
    s.append(svg("path", { d: "M12 3.500 V12" }), svg("path", { d: "M7 6.300 A8 8 0 1 0 17 6.300" }));
    b.type = "button";
    b.title = "Cerrar el casino";
    b.setAttribute("aria-label", "Cerrar el casino");
    b.appendChild(s);
    b.addEventListener("click", preguntar);
    return b;
  }

  function preguntar() {
    sonar("tic");
    const c = Recompensas.ventana("¿Cerrar el casino?", "vt-cerrar"), botones = el("div", "vt-botones");
    const seguir = Recompensas.boton("secundario", "Seguir jugando", () => Recompensas.cerrarVentana()), cerrar = Recompensas.boton("", "Cerrar el casino", apagar);
    c.appendChild(el("p", null, sesion.aMedias ? "Tienes una partida a medias: se cancela y recuperas lo que apostaste. Lo demás ya está guardado." : "Tu partida ya está guardada."));
    botones.append(cerrar, seguir);
    c.appendChild(botones);
    seguir.focus();
  }

  async function apagar() {
    document.body.appendChild(el("div", "vt-adios", "Guardando y cerrando…"));
    try { await fetch("/api/cerrar", { method: "POST", headers: { "X-Casino": "1" } }); } catch (e) { /* ya estaba apagado */ }
    window.close();
    setTimeout(() => { document.querySelector(".vt-adios").textContent = "El casino está cerrado. Ya puedes cerrar esta ventana."; }, 1500);
  }

  function preparar() {
    if (!esApp) return;
    document.body.classList.add("es-app");
    new EventSource("/api/presente");
    document.querySelector("#barra .cuenta").after(boton(""));
    document.body.appendChild(boton(" suelto"));
    addEventListener("resize", () => { if (llena()) estuvoLlena = true; });
    ["pointerup", "keydown"].forEach((t) => document.addEventListener(t, llenarPantalla));
  }

  return { preparar };
})();
