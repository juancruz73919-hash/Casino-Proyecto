"use strict";
/* Las tres ranuras de guardado. El servidor guarda solo la partida activa después de cada acción. */
const Partidas = (() => {
  const RUTA = "/api/partidas";
  let datos = null;

  const fecha = (iso) => {
    const d = new Date(iso);
    return isNaN(d) ? "" : d.toLocaleString("es", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  };
  const resumen = (r) => "nivel " + r.nivel + ", " + r.saldo.toLocaleString("es", MILES) + " " + unidad(r.saldo);

  async function refrescar() {
    try { datos = await api(RUTA); } catch (e) { return; }
    const r = datos.ranuras.find((x) => x.activa);
    const b = $("abrir-partidas");
    if (b) b.textContent = r ? "Partida " + r.numero + ": " + resumen(r) : "Elegir partida";
    if (datos.problema) mostrarError(datos.problema);
  }

  async function pedir(accion, ranura) {
    try {
      await api(RUTA + "/" + accion, "POST", { ranura });
      location.reload();                        // toda la página se vuelve a leer de la partida elegida
    } catch (e) { mostrarError(e.message); }
  }

  function tarjeta(r) {
    const caja = el("article", "pt-ranura" + (r.activa ? " activa" : ""));
    caja.dataset.ranura = r.numero;
    caja.appendChild(el("h3", null, "Partida " + r.numero));
    let linea = "Vacía", detalle = "Empieza de cero con 1.000 " + MONEDA;
    if (r.danada) { linea = "Archivo dañado"; detalle = "No se puede abrir. Bórrala para volver a usarla."; }
    else if (!r.vacia) {
      linea = resumen(r);
      detalle = r.cartas + (r.cartas === 1 ? " carta" : " cartas") + " en el álbum. " + (fecha(r.guardado) ? "Guardada el " + fecha(r.guardado) : "");
    }
    caja.appendChild(el("strong", null, linea.charAt(0).toUpperCase() + linea.slice(1)));
    caja.appendChild(el("small", null, detalle));
    const botones = el("div", "pt-botones");
    if (r.activa) botones.appendChild(el("span", "pt-actual", "Jugando ahora"));
    else if (!r.danada) botones.appendChild(Recompensas.boton("pt-abrir", r.vacia ? "Nueva partida" : "Continuar", () => pedir("abrir", r.numero)));
    if (!r.vacia) {
      const borrar = Recompensas.boton("secundario pt-borrar", "Borrar", () => {
        if (borrar.dataset.seguro) return pedir("borrar", r.numero);
        borrar.dataset.seguro = "1";            // la segunda pulsación confirma
        borrar.textContent = "¿Borrar para siempre?";
        setTimeout(() => { delete borrar.dataset.seguro; borrar.textContent = "Borrar"; }, 4000);
      });
      botones.appendChild(borrar);
    }
    caja.appendChild(botones);
    return caja;
  }

  async function abrir() {
    await refrescar();
    if (!datos) return;
    const c = Recompensas.ventana("Tus partidas");
    c.appendChild(el("p", null, "El progreso se guarda solo después de cada jugada."));
    datos.ranuras.forEach((r) => c.appendChild(tarjeta(r)));
  }

  return { refrescar, abrir };
})();
