"use strict";
/*
  El lobby: una calle de noche. Cada juego es un local con su tejado, su letrero y su farol;
  al final están el gacha y el almacén. Un juego nuevo sale solo; si quieres, dale su fachada en FACHADAS.
*/
const FACHADAS = {                                     // techo: tejas · toldo · neon · pagoda · noren
  blackjack:      { techo: "tejas", muro: "#4a2733", color: "#3a2a66" },
  dados:          { techo: "noren", muro: "#4a2617", color: "#22305e" },
  tragamonedas:   { techo: "neon", muro: "#26123f", color: "#ff4fa0" },
  ruleta:         { techo: "toldo", muro: "#3b2145", color: "#c4203b" },
  carreras:       { techo: "toldo", muro: "#4f2a3c", color: "#2f7d52" },
  ruleta_europea: { techo: "tejas", muro: "#5a1230", color: "#7d1230" },
  crash:          { techo: "neon", muro: "#16194a", color: "#7be0ff" },
  raspa:          { techo: "tejas", muro: "#6b2a2a", color: "#b8321f" },
  torre:          { techo: "pagoda", muro: "#1f3f4a", color: "#24524d" },
  pesca:          { techo: "noren", muro: "#1d4a4a", color: "#1f7f84" },
  gacha:          { techo: "toldo", muro: "#56234a", color: "#d8608a" },
  tienda:         { techo: "noren", muro: "#4e2f1a", color: "#7a4526" },
};

function dibujarTecho(tipo, color) {
  const s = svg("svg", { viewBox: "0 0 240 70", class: "techo " + tipo, "aria-hidden": "true", preserveAspectRatio: "none" });
  const g = Escenas.pincel(s), oro = "#dcb55c", tinta = "#170d1e";
  if (tipo === "tejas" || tipo === "pagoda") {
    if (tipo === "pagoda") {
      g.r(88, 14, 64, 22, "#a5202f"); g.r(104, 18, 32, 18, "#ffd98a");
      g.p("M58 18 Q78 13 92 0 H148 Q162 13 182 18 V23 H58 Z", color, { stroke: oro, "stroke-width": 1.6 });
    }
    g.p("M0 58 Q22 52 34 26 H206 Q218 52 240 58 V68 H0 Z", color, { stroke: oro, "stroke-width": 2 });
    for (let x = 44; x < 204; x += 14) g.linea("M" + x + " 29 L" + (120 + (x - 120) * 1.26).toFixed(0) + " 56", "rgba(0,0,0,.32)", 2.4);
    for (let x = 8; x < 236; x += 14) g.c(x + 2, 62, 4.6, tinta);
    g.r(30, 20, 180, 8, tinta, { rx: 4 }); g.c(30, 24, 7, oro); g.c(210, 24, 7, oro);
  } else if (tipo === "toldo") {
    g.r(4, 14, 232, 12, tinta);
    for (let i = 0; i < 10; i++) { const x = 4 + i * 23.2; g.p("M" + x + " 24 H" + (x + 23.2) + " V54 a11.6 11.6 0 0 1 -23.2 0 Z", i % 2 ? "#f5ecd9" : color); }
    g.r(4, 24, 232, 8, tinta, { opacity: 0.22 });
  } else if (tipo === "noren") {
    g.p("M0 22 L12 4 H228 L240 22 Z", "#3a1c0d", { stroke: oro, "stroke-width": 1.6 }); g.r(8, 22, 224, 7, tinta);
    for (let i = 0; i < 5; i++) { const x = 14 + i * 43; g.p("M" + x + " 28 h41 v" + (34 + (i % 2) * 5) + " q-20 5 -41 0 Z", color); g.c(x + 20.5, 47, 7.5, "none", { stroke: "#f5ecd9", "stroke-width": 2.4 }); }
  } else {
    g.r(6, 20, 228, 48, "#140a26");
    const tubo = (d, c, w) => { g.linea(d, c, w * 3, { opacity: 0.25 }); g.linea(d, c, w, { class: "es-neon" }); };
    tubo("M14 28 H226 V60 H14 Z", color, 3);
    for (let x = 30; x < 220; x += 20) g.c(x, 44, 4, (x / 20) % 2 > 1 ? "#ffd84d" : color, { class: "es-titila", style: "animation-delay:-" + x / 40 + "s" });
    tubo("M96 20 L120 4 L144 20", "#ffd84d", 3);
  }
  return s;
}

function crearLocal({ id, clave, nombre, texto, arte, alPulsar }) {
  const f = FACHADAS[clave] || { techo: "tejas", muro: "#3a2050", color: "#56298a" };
  const b = el("button", "tarjeta local techo-" + f.techo);
  b.type = "button";
  if (id) b.id = id;
  b.style.setProperty("--muro", f.muro);
  b.style.setProperty("--rotulo", f.techo === "neon" ? f.color : "#dcb55c");
  const faroles = ["izq", "der"].map((lado) => { const x = el("i", "farol-local " + lado); x.setAttribute("aria-hidden", "true"); return x; });
  b.append(dibujarTecho(f.techo, f.color), el("span", "nombre", nombre), arte, el("span", "descripcion", texto), ...faroles);
  b.addEventListener("click", alPulsar);
  return b;
}

function cieloCalle() {                                // la luna, el monte y los tejados del fondo
  const s = svg("svg", { viewBox: "0 0 1200 300", preserveAspectRatio: "xMidYMin slice", "aria-hidden": "true" });
  const g = Escenas.pincel(s);
  g.r(0, 0, 1200, 300, g.degradado([0, "#10163d", 0.55, "#3c2763", 1, "#7a3a63"]));
  Escenas.estrellas(g, 80, 170, 17);
  g.c(1050, 48, 34, "#fff3cf"); g.c(1050, 48, 58, "#fff3cf", { opacity: 0.16 });
  g.grupo({ transform: "translate(-235 -92) scale(1.15)" }, (o) => {
    o.p("M640 250 C760 190 812 124 838 98 L862 98 C890 126 940 192 1060 250 Z", "#4c3d7c"); o.p("M838 98 L862 98 C872 108 882 122 892 137 L878 131 L870 144 L858 130 L849 146 L840 130 L828 142 L822 124 C829 114 834 104 838 98 Z", "#e9e4f5");
  });
  Escenas.nube(g, 1090, 84, 0.5, "#9a7ab0", 0.5); Escenas.nube(g, 600, 84, 0.45, "#9a7ab0", 0.45); Escenas.nube(g, 350, 52, 0.5, "#6a5a9c", 0.45);
  [[-20, 190, 150, 40], [140, 200, 120, 30], [270, 180, 170, 46], [450, 204, 110, 26], [570, 190, 150, 38], [1010, 192, 120, 36], [1110, 180, 130, 44]].forEach(([x, y, w]) => {
    g.r(x + 12, y + 8, w - 24, 110, "#1f1238"); Escenas.tejado(g, x, y, w, "#150b2a");
    for (let k = x + 26; k < x + w - 34; k += 30) g.r(k, y + 24, 13, 16, "#ffcf7a", { opacity: 0.75 });
  });
  g.linea("M0 128 Q160 168 320 132 T640 134 T960 130 T1200 134", "#120a24", 2.4);
  for (let x = 46; x < 1200; x += 92) Escenas.farol(g, x, 138 + Math.sin(x / 50) * 8, 0.34, (x / 92) % 2 > 1 ? "#ffb84d" : "#f0513f");
  return s;
}

function construirCalle(juegos, jugador) {
  $("calle-cielo").replaceChildren(cieloCalle());
  juegos.forEach((j) => {
    const b = crearLocal({ clave: j.id, nombre: j.nombre, texto: DESCRIPCIONES[j.id] || "Prueba tu suerte en esta mesa.", arte: arteJuego(j.id), alPulsar: () => { sonar("tic"); abrirJuego(j, jugador); } });
    b.dataset.juego = j.id;
    $("juegos").appendChild(b);
  });
  // los dos locales que no son mesas
  const cartas = el("span", "arte arte-gacha");
  cartas.append(...abanico(["fuji", "luna", "zorro9"]));
  $("juegos").appendChild(crearLocal({ id: "cartel-gacha", clave: "gacha", nombre: "Cartas hanafuda", texto: "Abre sobres y completa tu álbum.", arte: cartas, alPulsar: () => { sonar("tic"); abrirGacha(); } }));
  const tendero = el("span", "arte arte-tienda");
  tendero.appendChild(dibujarTanuki());
  $("juegos").appendChild(crearLocal({ id: "local-tienda", clave: "tienda", nombre: "Almacén del tanuki", texto: "Cartas, dados, guantes y amuletos.", arte: tendero, alPulsar: () => { sonar("tic"); abrirTienda($("local-tienda")); } }));
  document.querySelectorAll(".arte-gacha, .arte-tienda").forEach((x) => x.setAttribute("aria-hidden", "true"));
}
