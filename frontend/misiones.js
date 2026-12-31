"use strict";
/* Las tres misiones del día. El servidor lleva la cuenta y paga (/api/misiones). */
const Misiones = (() => {
  let datos = null;

  const cumplidas = () => datos.misiones.filter((m) => m.lista).length;
  const porCobrar = () => datos.misiones.filter((m) => m.lista && !m.cobrada).length;

  function pintarBoton(b) {
    if (!datos) { b.hidden = true; return; }
    b.hidden = false;
    const n = porCobrar();
    b.classList.toggle("listo", n > 0);
    b.textContent = n > 0 ? "Cobrar " + (n === 1 ? "misión" : n + " misiones") : "Misiones de hoy: " + cumplidas() + " de " + datos.misiones.length;
  }

  function boton() {
    const b = Recompensas.boton("ms-boton", "", abrir);
    pintarBoton(b);
    return b;
  }

  // avisar = después de una ronda: anuncia las que acaban de cumplirse
  async function refrescar(avisar) {
    const antes = datos;
    try { datos = await api("/api/misiones"); } catch (e) { return; }
    document.querySelectorAll(".ms-boton").forEach(pintarBoton);
    if (!avisar || !antes) return;
    datos.misiones.forEach((m) => {
      const previa = antes.misiones.find((x) => x.id === m.id);
      if (m.lista && !m.cobrada && previa && !previa.lista) Recompensas.anunciar({ tipo: "mision", texto: m.texto });
    });
  }

  async function cobrar(m, caja) {
    caja.querySelectorAll("button").forEach((b) => (b.disabled = true));
    try {
      const r = await api("/api/misiones/cobrar", "POST", { mision: m.id });
      sonar("monedas");
      if (r.cofre) Recompensas.anunciar({ tipo: "cofre" });
    } catch (e) { mostrarError(e.message); }
    await refrescar(false);
    await Recompensas.refrescar();
    Recompensas.mostrarSaldo();
    if (caja.isConnected) llenar(caja);
  }

  function llenar(c) {
    c.replaceChildren();
    datos.misiones.forEach((m) => {
      const t = el("article", "ms-mision" + (m.cobrada ? " cobrada" : m.lista ? " lista" : ""));
      t.dataset.mision = m.id;
      const texto = el("div", "ms-texto");
      texto.append(el("strong", null, m.texto), Recompensas.barra(m.progreso, m.objetivo));
      texto.appendChild(el("small", null, m.progreso.toLocaleString("es", MILES) + " de " + m.objetivo.toLocaleString("es", MILES) + ". Premio: " + chelines(m.premio)));
      t.appendChild(texto);
      const juego = (sesion.juegos || []).find((j) => j.id === m.juego);
      if (m.cobrada) t.appendChild(el("span", "ms-hecha", "Cobrada"));
      else if (m.lista) t.appendChild(Recompensas.boton("ms-cobrar", "Cobrar", () => cobrar(m, c)));
      else if (juego) t.appendChild(Recompensas.boton("secundario ms-ir", "Ir a la mesa", () => { Recompensas.cerrarVentana(); abrirJuego(juego, sesion.jugadorBase); }));
      c.appendChild(t);
    });
    const h = Math.floor(datos.segundos / 3600), min = Math.ceil((datos.segundos % 3600) / 60);
    c.appendChild(el("p", "ms-nota", (datos.misiones.every((m) => m.cobrada) ? "¡Hiciste las tres! " : "Cobra las tres y recibes un cofre. ")
      + "Misiones nuevas en " + (h ? h + " h " : "") + min + " min."));
  }

  async function abrir() {
    await refrescar(false);
    if (datos) llenar(Recompensas.ventana("Misiones de hoy"));
  }

  return { boton, refrescar, abrir };
})();
