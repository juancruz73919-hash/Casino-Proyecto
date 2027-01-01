"use strict";
/*
  El reto del zorro: un duelo de kitsune-ken cada 5 niveles. El servidor elige la seña del zorro
  después de recibir la tuya; aquí solo se enseña el resultado.
*/
const Jefe = (() => {
  const SENAS = { zorro: ["🦊", "Zorro", "engaña al alcalde"], cazador: ["🏹", "Cazador", "caza al zorro"], alcalde: ["🏮", "Alcalde", "manda al cazador"] };
  const NOMBRES = { "": "blanca", roja: "roja", dorada: "dorada", negra: "negra", sakura: "de sakura" };

  function vestir(mascara) {                    // la máscara que lleva el crupier en todas las mesas
    ["roja", "dorada", "negra", "sakura"].forEach((m) => document.body.classList.toggle("mascara-" + m, m === mascara));
  }

  function boton(jefe) {                        // el del panel
    if (!jefe) return null;
    let texto = "Reto del zorro: nivel " + jefe.nivel, listo = false;
    if (jefe.duelo) { texto = "Seguir el duelo con el zorro"; listo = true; }
    else if (jefe.desbloqueado && jefe.espera) texto = "El zorro vuelve en " + jefe.espera + (jefe.espera === 1 ? " partida" : " partidas");
    else if (jefe.desbloqueado) { texto = "Retar al zorro"; listo = true; }
    const b = Recompensas.boton("rc-jefe" + (listo ? " listo" : ""), texto, () => abrir(jefe));
    b.disabled = !listo;
    return b;
  }

  async function abrir(jefe) {
    let duelo;
    try { duelo = await api("/api/recompensas/jefe", "POST", {}); }
    catch (e) { return mostrarError(e.message); }
    const c = Recompensas.ventana("El zorro de la casa", "centrada jf-ventana");
    const zorro = el("div", "jf-zorro mascara-" + (jefe.mascara || "blanca"));
    const busto = Zorro.busto();
    zorro.appendChild(busto);
    const marcador = el("div", "jf-marcador");
    const choque = el("div", "jf-choque");
    const texto = el("p", "jf-texto");
    texto.setAttribute("role", "status");
    const botones = el("div", "jf-botones");
    const regla = el("p", "jf-regla", "El zorro engaña al alcalde, el alcalde manda al cazador y el cazador caza al zorro. Gana quien llegue a 3; los empates se repiten.");
    c.append(zorro, marcador, choque, texto, botones, regla);

    const puntos = (n, quien) => {
      const f = el("span", "jf-puntos");
      f.appendChild(el("b", null, quien));
      for (let i = 0; i < duelo.para; i++) f.appendChild(el("i", i < n ? "lleno" : ""));
      f.setAttribute("aria-label", quien + ": " + n);
      return f;
    };
    const pintarMarcador = () => marcador.replaceChildren(puntos(duelo.mios, "Tú"), puntos(duelo.suyos, "Zorro"));
    const anunciar = () => {
      texto.textContent = "«Voy a sacar " + SENAS[duelo.pista][1].toLowerCase() + "», dice. Cumple su palabra el " + jefe.palabra + " % de las veces.";
    };
    const pieza = (id, clase) => { const p = el("span", "jf-sena " + clase, SENAS[id][0]); p.setAttribute("aria-label", SENAS[id][1]); return p; };

    async function jugar(mia) {
      botones.querySelectorAll("button").forEach((b) => (b.disabled = true));
      let r;
      try { r = await api("/api/recompensas/jefe/jugar", "POST", { sena: mia }); }
      catch (e) { mostrarError(e.message); return; }
      const tapada = el("span", "jf-sena tapada", "?");
      choque.replaceChildren(pieza(mia, "mia"), tapada);
      sonar("carta");
      await pausa(reducir ? 0 : 750);
      if (!c.isConnected) return;
      choque.replaceChildren(pieza(mia, "mia" + (r.resultado > 0 ? " vence" : "")), pieza(r.zorro, "suya" + (r.resultado < 0 ? " vence" : "")));
      Zorro.animo(busto, r.resultado > 0 ? "mueca" : r.resultado < 0 ? "feliz" : "guino", 2200);
      sonar(r.resultado > 0 ? "cofre" : r.resultado < 0 ? "perder" : "empate");
      texto.textContent = r.resultado > 0 ? "¡Punto para ti!" : r.resultado < 0 ? "Punto para el zorro." : "Empate, se repite.";
      duelo = r;
      pintarMarcador();
      await pausa(reducir ? 500 : 1200);
      if (!c.isConnected) return;
      if (r.terminado) return terminar(r);
      anunciar();
      botones.querySelectorAll("button").forEach((b) => (b.disabled = false));
    }

    async function terminar(r) {
      botones.remove();
      regla.remove();
      Zorro.animo(busto, r.gano ? "asombro" : "feliz");
      if (r.gano) {
        texto.textContent = "¡Venciste al zorro! Ganas " + chelines(r.premio) + (r.mascara ? " y su máscara " + NOMBRES[r.mascara] + ", que ya lleva el crupier." : ".");
        c.classList.add("jf-victoria");
        sonar("nivel");
        sonar("ganar", { intensidad: 3 });
        if (!reducir) lloverMonedas(zorro.closest(".rc-velo"), 60, 3600);
      } else {
        texto.textContent = "El zorro se ríe y se va. Podrás retarlo otra vez dentro de " + r.espera + " partidas.";
      }
      await Recompensas.refrescar();
      Recompensas.mostrarSaldo();
      revisarLogros(true);
    }

    Object.keys(SENAS).forEach((id) => {
      const b = Recompensas.boton("jf-elegir", "", () => jugar(id));
      b.dataset.sena = id;
      b.append(el("span", "jf-icono", SENAS[id][0]), el("strong", null, SENAS[id][1]), el("small", null, SENAS[id][2]));
      botones.appendChild(b);
    });
    pintarMarcador();
    anunciar();
  }

  function selector(jefe) {                     // las máscaras ganadas, en la ventana de nivel
    const caja = el("div", "rc-temas");
    ["", "roja", "dorada", "negra", "sakura"].forEach((m, i) => {
      const tiene = m === "" || jefe.mascaras.includes(m);
      const nombre = "Máscara " + NOMBRES[m];
      const b = Recompensas.boton("jf-mascara", tiene ? nombre : nombre + " (zorro del nivel " + i * 5 + ")", async () => {
        try { await api("/api/recompensas/mascara", "POST", { mascara: m }); } catch (e) { return mostrarError(e.message); }
        vestir(m);
        caja.querySelectorAll("button").forEach((x) => x.classList.toggle("activo", x === b));
      });
      b.disabled = !tiene;
      if (m === jefe.puesta) b.classList.add("activo");
      caja.appendChild(b);
    });
    return caja;
  }

  return { boton, vestir, selector };
})();
