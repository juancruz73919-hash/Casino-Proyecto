"use strict";
/*
  Sonido del casino. Todo se genera en el navegador con Web Audio: no hay archivos de audio.

    Sonido.tocar("ficha")          reproduce un efecto (ver SONIDOS abajo)
    Sonido.motor.iniciar()         ruido continuo del cohete; .ajustar(multiplicador) y .detener()
    Sonido.alternarEfectos()       activa/desactiva los efectos   (se recuerda entre visitas)
    Sonido.alternarMusica()        activa/desactiva la música     (se recuerda entre visitas)

  Los navegadores no dejan sonar nada hasta que la persona toca la página, así que el audio se
  "despierta" con la primera pulsación. Si algo falla (o no hay audio), el juego sigue sin sonido.
  Para cambiar el volumen general o el de la música, edita las dos constantes de abajo.
*/
const Sonido = (() => {
  const VOLUMEN = 0.7;           // volumen general, de 0 a 1
  const VOLUMEN_MUSICA = 0.5;    // la música respecto a lo general

  let ctx = null, busEfectos = null, busMusica = null;
  let efectos = leer("casino.sonido", true);
  let musica = leer("casino.musica", false);   // la música empieza apagada: es opcional

  function leer(clave, porDefecto) {
    try { const v = localStorage.getItem(clave); return v === null ? porDefecto : v === "1"; }
    catch (e) { return porDefecto; }
  }
  function guardar(clave, valor) {
    try { localStorage.setItem(clave, valor ? "1" : "0"); } catch (e) { /* sin almacenamiento */ }
  }

  /* ---------- cadena de audio: efectos y música → volumen general → compresor → altavoces ---------- */
  function crearCadena(c) {
    const comp = c.createDynamicsCompressor();     // evita que varios sonidos a la vez saturen
    comp.threshold.value = -14;
    comp.knee.value = 12;
    comp.ratio.value = 4;
    comp.attack.value = 0.003;
    comp.release.value = 0.2;
    const general = c.createGain();
    general.gain.value = VOLUMEN;
    general.connect(comp);
    comp.connect(c.destination);
    const fx = c.createGain();
    fx.connect(general);
    const mu = c.createGain();
    mu.connect(general);
    return { efectos: fx, musica: mu };
  }

  function asegurar() {
    if (ctx) return ctx;
    const Clase = window.AudioContext || window.webkitAudioContext;
    if (!Clase) return null;
    try { ctx = new Clase(); } catch (e) { return null; }
    const cadena = crearCadena(ctx);
    busEfectos = cadena.efectos;
    busMusica = cadena.musica;
    busMusica.gain.value = 0;
    return ctx;
  }

  function despertar() {
    const c = asegurar();
    if (c && c.state === "suspended") c.resume().catch(() => {});
    return c;
  }

  /* ---------- piezas para construir sonidos ---------- */
  function bufferRuido(c) {                        // un segundo de ruido blanco, reutilizado
    if (!c._ruido) {
      const b = c.createBuffer(1, c.sampleRate, c.sampleRate);
      const d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      c._ruido = b;
    }
    return c._ruido;
  }

  // Un golpe de ruido filtrado (clics, roces, explosiones)
  function golpe(c, salida, t, { tipo = "bandpass", f = 2000, f2, q = 1, dur = 0.05, vol = 0.4 }) {
    const fuente = c.createBufferSource();
    fuente.buffer = bufferRuido(c);
    const filtro = c.createBiquadFilter();
    filtro.type = tipo;
    filtro.Q.value = q;
    filtro.frequency.setValueAtTime(f, t);
    if (f2) filtro.frequency.exponentialRampToValueAtTime(f2, t + dur);
    const g = c.createGain();
    const compensacion = tipo === "bandpass" ? Math.min(6, Math.sqrt((11000 * q) / f)) : 1;   // un filtro estrecho quita energía
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol * compensacion, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    fuente.connect(filtro);
    filtro.connect(g);
    g.connect(salida);
    fuente.start(t, Math.random() * 0.5);
    fuente.stop(t + dur + 0.02);
  }

  // Una nota (campanitas, tonos, golpes graves)
  function tono(c, salida, t, { f = 440, f2, tipo = "sine", dur = 0.2, vol = 0.3, ataque = 0.005 }) {
    const osc = c.createOscillator();
    osc.type = tipo;
    osc.frequency.setValueAtTime(f, t);
    if (f2) osc.frequency.exponentialRampToValueAtTime(f2, t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + ataque);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(salida);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  /* ---------- los efectos: (contexto, salida, instante, opciones) ---------- */
  const SONIDOS = {
    // subida de nivel: escalera de campanas y un acorde final
    nivel(c, o, t) {
      [523, 659, 784, 1047].forEach((f, i) => tono(c, o, t + i * 0.11, { f, tipo: "triangle", dur: 0.3, vol: 0.22 }));
      [1047, 1319, 1568].forEach((f) => tono(c, o, t + 0.5, { f, tipo: "triangle", dur: 0.9, vol: 0.13 }));
    },
    // la puerta corrediza: madera que se desliza y golpea
    corrediza(c, o, t) {
      golpe(c, o, t, { tipo: "bandpass", f: 700, f2: 1500, dur: 0.26, vol: 0.11 });
      golpe(c, o, t + 0.27, { tipo: "lowpass", f: 500, f2: 120, dur: 0.09, vol: 0.34 });
      golpe(c, o, t + 0.36, { tipo: "bandpass", f: 1500, f2: 600, dur: 0.38, vol: 0.09 });
    },
    // la lengüeta de la ruleta contra una clavija
    clavija(c, o, t, op) {
      const v = 0.3 * (op.fuerza || 0.6);
      golpe(c, o, t, { f: 2100, q: 4, dur: 0.02, vol: v * 0.6 });
      tono(c, o, t, { f: 1250, f2: 900, dur: 0.035, vol: v * 0.5 });
    },
    // un punto alto: el cohete pasa de ×2, ×5… o la rueda cae en premio
    hito(c, o, t) {
      [784, 1175, 1568].forEach((f, i) => tono(c, o, t + i * 0.05, { f, tipo: "triangle", dur: 0.5, vol: 0.14 }));
    },
    // un fuego artificial que se abre
    petardo(c, o, t) {
      golpe(c, o, t, { tipo: "lowpass", f: 900, f2: 90, dur: 0.4, vol: 0.3 });
      for (let i = 0; i < 6; i++) golpe(c, o, t + 0.1 + Math.random() * 0.4, { tipo: "highpass", f: 4200, dur: 0.03, vol: 0.06 });
    },
    // la foto de la llegada
    foto(c, o, t) {
      golpe(c, o, t, { tipo: "highpass", f: 3800, f2: 900, dur: 0.07, vol: 0.4 });
      golpe(c, o, t + 0.1, { tipo: "highpass", f: 2600, dur: 0.05, vol: 0.25 });
      [659, 988].forEach((f, i) => tono(c, o, t + 0.14 + i * 0.09, { f, tipo: "triangle", dur: 0.4, vol: 0.14 }));
    },
    // una mejora del árbol: un arpa breve y pétalos al viento
    florecer(c, o, t) {
      [587, 740, 880, 1175, 1480, 1760].forEach((f, i) => tono(c, o, t + i * 0.055, { f, tipo: "triangle", dur: 0.55, vol: 0.15 }));
      golpe(c, o, t + 0.1, { tipo: "highpass", f: 2500, f2: 6500, dur: 0.6, vol: 0.05 });
    },
    // empieza un festival: tres golpes de taiko y una campanilla
    festival(c, o, t) {
      [0, 0.2, 0.32].forEach((d, i) => {
        tono(c, o, t + d, { f: i === 1 ? 105 : 130, f2: 58, dur: 0.32, vol: 0.5 });
        golpe(c, o, t + d, { tipo: "lowpass", f: 900, f2: 200, dur: 0.07, vol: 0.25 });
      });
      [1175, 1760].forEach((f, i) => tono(c, o, t + 0.55 + i * 0.09, { f, tipo: "triangle", dur: 0.7, vol: 0.13 }));
    },
    // la racha se enciende: un soplo que sube
    racha(c, o, t) {
      golpe(c, o, t, { f: 500, f2: 3500, q: 1, dur: 0.4, vol: 0.2 });
      tono(c, o, t, { f: 330, f2: 990, tipo: "sawtooth", dur: 0.35, vol: 0.08 });
    },
    // empieza la fiebre: sirena de pachinko y campanas
    fiebre(c, o, t) {
      for (let i = 0; i < 3; i++) tono(c, o, t + i * 0.24, { f: 620, f2: 1240, tipo: "square", dur: 0.22, vol: 0.07 });
      [784, 988, 1175, 1568, 1976].forEach((f, i) => tono(c, o, t + 0.7 + i * 0.07, { f, tipo: "triangle", dur: 0.5, vol: 0.16 }));
    },
    // el botón de jugar: un golpe hueco de madera lacada
    jugar(c, o, t) {
      golpe(c, o, t, { tipo: "lowpass", f: 420, dur: 0.12, vol: 0.5 });
      tono(c, o, t, { f: 190, f2: 80, dur: 0.16, vol: 0.3 });
      tono(c, o, t + 0.05, { f: 1320, tipo: "triangle", dur: 0.25, vol: 0.08 });
    },
    // vas con todo: dos latidos graves
    latido(c, o, t) {
      [0, 0.2, 0.85, 1.05].forEach((x) => tono(c, o, t + x, { f: 70, f2: 42, dur: 0.16, vol: 0.4 }));
    },
    // la campanilla de la puerta del almacén
    puerta(c, o, t) {
      [0, 0.16, 0.34].forEach((x, i) => tono(c, o, t + x, { f: i % 2 ? 1976 : 2349, tipo: "triangle", dur: 0.55, vol: 0.12 }));
    },
    // caja registradora: golpe, campana y monedas
    registradora(c, o, t) {
      golpe(c, o, t, { tipo: "lowpass", f: 900, dur: 0.07, vol: 0.4 });
      golpe(c, o, t + 0.11, { tipo: "lowpass", f: 600, dur: 0.1, vol: 0.45 });
      [2093, 2637, 3136].forEach((f) => tono(c, o, t + 0.2, { f, tipo: "triangle", dur: 0.9, vol: 0.09 }));
      for (let i = 0; i < 5; i++) tono(c, o, t + 0.32 + i * 0.06, { f: 3200 + (i % 3) * 420, tipo: "triangle", dur: 0.08, vol: 0.07 });
    },
    // Torre: la puerta cruje, se abre a la luz (más aguda cada piso) o ruge el dragón
    crujido(c, o, t) {
      for (let i = 0; i < 7; i++) tono(c, o, t + i * 0.055, { f: 150 + (i % 3) * 38, f2: 120 + i * 13, tipo: "sawtooth", dur: 0.05, vol: 0.05 });
    },
    portal(c, o, t, op) {
      const base = 440 * Math.pow(2, Math.min(10, (op && op.nota) || 1) / 6);
      [1, 1.26, 1.5].forEach((k, i) => tono(c, o, t + i * 0.07, { f: base * k, tipo: "triangle", dur: 0.42, vol: 0.16 }));
    },
    rugido(c, o, t) {
      golpe(c, o, t, { tipo: "lowpass", f: 900, f2: 140, dur: 1, vol: 0.55 });
      tono(c, o, t, { f: 118, f2: 42, tipo: "sawtooth", dur: 0.95, vol: 0.2 });
      tono(c, o, t + 0.04, { f: 83, f2: 37, tipo: "square", dur: 0.85, vol: 0.1 });
    },
    // Pesca: el hilo vuela, el agua salpica y algo tira
    lanzarcana(c, o, t) { golpe(c, o, t, { f: 700, f2: 3200, q: 1.4, dur: 0.32, vol: 0.2 }); },
    chapuzon(c, o, t, op) {
      const v = op && op.suave ? 0.5 : 1;
      golpe(c, o, t, { tipo: "lowpass", f: 1500, f2: 380, dur: 0.34, vol: 0.4 * v });
      [0.06, 0.13, 0.21].forEach((x, i) => tono(c, o, t + x, { f: 520 + i * 210, f2: 900 + i * 260, dur: 0.07, vol: 0.09 * v }));
    },
    picada(c, o, t) {
      tono(c, o, t, { f: 300, f2: 95, dur: 0.18, vol: 0.34 });
      for (let i = 0; i < 6; i++) tono(c, o, t + 0.12 + i * 0.045, { f: 1500, tipo: "square", dur: 0.02, vol: 0.05 });
    },
    // un cofre que se abre
    cofre(c, o, t) {
      golpe(c, o, t, { tipo: "lowpass", f: 700, dur: 0.14, vol: 0.4 });
      [880, 1175, 1760].forEach((f, i) => tono(c, o, t + 0.18 + i * 0.08, { f, dur: 0.5, vol: 0.14 }));
    },
    // redoble antes del último carrete
    tension(c, o, t) {
      for (let i = 0; i < 16; i++) tono(c, o, t + i * 0.13 * (1 + i * 0.012), { f: 140 + i * 14, tipo: "triangle", dur: 0.1, vol: 0.1 + i * 0.008 });
    },
    // una ficha de cerámica que choca con otra
    ficha(c, o, t, op) {
      const v = op.suave ? 0.5 : 1;
      const af = 1 + (Math.random() - 0.5) * 0.12;        // cada ficha suena un poco distinta
      golpe(c, o, t, { f: 3600 * af, q: 3, dur: 0.035, vol: 0.3 * v });
      tono(c, o, t, { f: 2500 * af, f2: 2100 * af, dur: 0.09, vol: 0.22 * v });
      golpe(c, o, t + 0.045, { f: 4200 * af, q: 4, dur: 0.03, vol: 0.2 * v });
      tono(c, o, t + 0.045, { f: 3100 * af, dur: 0.12, vol: 0.14 * v });
    },
    // varias fichas a la vez (apostar, vaciar la mesa)
    fichas(c, o, t) {
      let x = 0;
      for (let i = 0; i < 5; i++) {
        SONIDOS.ficha(c, o, t + x, { suave: i > 1 });
        x += 0.03 + Math.random() * 0.04;
      }
    },
    // una carta que se desliza sobre el fieltro
    carta(c, o, t) {
      golpe(c, o, t, { tipo: "highpass", f: 1500, f2: 6500, dur: 0.13, vol: 0.4 });
      tono(c, o, t + 0.09, { f: 140, f2: 90, dur: 0.06, vol: 0.12 });
    },
    // dados rodando y frenando
    dado(c, o, t) {
      let x = 0, paso = 0.04;
      for (let i = 0; i < 8; i++) {
        const vol = 0.32 * (1 - i * 0.08);
        golpe(c, o, t + x, { f: 1500 + Math.random() * 1200, q: 2, dur: 0.03, vol: vol * 0.5 });
        tono(c, o, t + x, { f: 600 + Math.random() * 400, dur: 0.04, vol: vol * 0.35 });
        x += paso;
        paso *= 1.22;
      }
    },
    // rueda: los «tic» se espacian al frenar (opciones: dur en segundos, ticks = casillas que pasan)
    rueda(c, o, t, op) {
      const dur = op.dur || 4.2, n = Math.min(op.ticks || 100, 150);
      let ultimo = -1;
      for (let i = 1; i <= n; i++) {
        const x = dur * (1 - Math.pow(1 - i / n, 1 / 3));
        if (x - ultimo < 0.016) continue;                 // si van muy pegados se funden en un zumbido
        ultimo = x;
        const v = 0.12 + 0.2 * (x / dur);                 // suenan más fuerte al frenar
        golpe(c, o, t + x, { f: 2300, q: 5, dur: 0.018, vol: v * 0.35 });
        tono(c, o, t + x, { f: 1700, dur: 0.025, vol: v * 0.4 });
      }
      tono(c, o, t + dur, { f: 880, f2: 700, tipo: "triangle", dur: 0.18, vol: 0.12 });   // la bola cae
    },
    giro(c, o, t) {                                       // un carrete de la tragamonedas girando
      golpe(c, o, t, { f: 2000, q: 3, dur: 0.02, vol: 0.1 });
      tono(c, o, t, { f: 1500, dur: 0.025, vol: 0.12 });
    },
    parada(c, o, t) {                                     // un carrete que se detiene
      tono(c, o, t, { f: 200, f2: 90, dur: 0.14, vol: 0.35 });
      golpe(c, o, t, { tipo: "lowpass", f: 900, dur: 0.08, vol: 0.3 });
    },
    casco(c, o, t) {                                      // el galope de un caballo
      tono(c, o, t, { f: 95, f2: 55, dur: 0.09, vol: 0.5 });
      golpe(c, o, t, { tipo: "lowpass", f: 700, dur: 0.06, vol: 0.3 });
    },
    // premio: más largo y brillante cuanto más grande (opciones: intensidad 1, 2 o 3)
    ganar(c, o, t, op) {
      const n = op.intensidad || 1;
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        tono(c, o, t + i * 0.085, { f, tipo: "triangle", dur: 0.45, vol: 0.2 });
        tono(c, o, t + i * 0.085, { f: f * 2, dur: 0.3, vol: 0.05 });
      });
      if (n >= 2) {
        [1046.5, 1318.5, 1568, 2093].forEach((f, i) =>
          tono(c, o, t + 0.4 + i * 0.075, { f, tipo: "triangle", dur: 0.5, vol: 0.16 }));
      }
      if (n >= 3) {                                       // lluvia de fichas
        for (let i = 0; i < 14; i++) {
          const x = t + 0.9 + i * 0.07 + Math.random() * 0.04;
          SONIDOS.ficha(c, o, x, { suave: true });
          tono(c, o, x, { f: 2093 + Math.random() * 600, dur: 0.15, vol: 0.05 });
        }
      }
      tono(c, o, t + 0.3 + (n >= 2 ? 0.3 : 0), { f: 2093, dur: 0.8, vol: 0.06 });   // brillo final
    },
    perder(c, o, t) {                                     // dos notas que bajan, suaves
      tono(c, o, t, { f: 329.63, f2: 311, tipo: "triangle", dur: 0.28, vol: 0.16 });
      tono(c, o, t + 0.2, { f: 261.63, f2: 246, tipo: "triangle", dur: 0.4, vol: 0.16 });
    },
    empate(c, o, t) {
      tono(c, o, t, { f: 440, tipo: "triangle", dur: 0.3, vol: 0.28 });
    },
    ding(c, o, t) {                                       // cobrar a tiempo
      tono(c, o, t, { f: 1318.5, dur: 0.6, vol: 0.22 });
      tono(c, o, t, { f: 2637, dur: 0.4, vol: 0.08 });
    },
    bip(c, o, t) {                                        // cuenta atrás del cohete
      tono(c, o, t, { f: 880, tipo: "square", dur: 0.12, vol: 0.14 });
    },
    despegue(c, o, t) {
      tono(c, o, t, { f: 1320, tipo: "square", dur: 0.28, vol: 0.08 });
      golpe(c, o, t, { tipo: "lowpass", f: 400, f2: 2500, dur: 0.5, vol: 0.3 });
    },
    explosion(c, o, t) {
      golpe(c, o, t, { tipo: "lowpass", f: 3500, f2: 150, dur: 0.9, vol: 0.75 });
      tono(c, o, t, { f: 130, f2: 28, dur: 0.7, vol: 0.5 });
    },
    raspar(c, o, t, op) {                                 // un roce sobre la lámina
      golpe(c, o, t, { f: 3800 + Math.random() * 1500, q: 0.7, dur: 0.07, vol: 0.16 * (op.fuerza || 1) });
    },
    brillo(c, o, t) {                                     // aparece el premio en el cartón
      [1568, 1975.5, 2349].forEach((f, i) => tono(c, o, t + i * 0.06, { f, dur: 0.35, vol: 0.1 }));
    },
    monedas(c, o, t) {                                    // código canjeado
      for (let i = 0; i < 7; i++) {
        const x = t + i * 0.06 + Math.random() * 0.03;
        tono(c, o, x, { f: i % 2 ? 2093 : 2637, dur: 0.18, vol: 0.09 });
        if (i % 2 === 0) SONIDOS.ficha(c, o, x, { suave: true });
      }
    },
    error(c, o, t) {
      tono(c, o, t, { f: 150, f2: 110, tipo: "sawtooth", dur: 0.22, vol: 0.2 });
    },
    entrar(c, o, t) {                                     // al entrar al casino
      tono(c, o, t, { f: 523.25, tipo: "triangle", dur: 0.35, vol: 0.12 });
      tono(c, o, t + 0.1, { f: 783.99, tipo: "triangle", dur: 0.5, vol: 0.12 });
    },
    invocar(c, o, t) {                                    // gacha: la carta se carga de luz
      [220, 293.66, 311.13, 440, 587.33, 622.25, 880].forEach((f, i) => tono(c, o, t + i * 0.19, { f, tipo: "triangle", dur: 0.7, vol: 0.1 + i * 0.02 }));
      golpe(c, o, t, { tipo: "highpass", f: 900, f2: 7000, dur: 1.4, vol: 0.12 });
    },
    luz(c, o, t) {                                        // gacha: sale una de las cinco luces
      tono(c, o, t, { f: 98, f2: 49, dur: 0.9, vol: 0.5 });
      golpe(c, o, t, { tipo: "lowpass", f: 1800, f2: 200, dur: 0.5, vol: 0.4 });
      [440, 587.33, 659.25, 880, 1174.66, 1318.5, 1760].forEach((f, i) => {
        tono(c, o, t + 0.18 + i * 0.075, { f, tipo: "triangle", dur: 1.1, vol: 0.2 });
        tono(c, o, t + 0.18 + i * 0.075, { f: f * 2, dur: 0.7, vol: 0.05 });
      });
    },
    logro(c, o, t) {                                      // un logro desbloqueado: escalera de notas brillantes
      [783.99, 987.77, 1174.66, 1567.98, 1975.53].forEach((f, i) => {
        tono(c, o, t + i * 0.09, { f, tipo: "triangle", dur: 0.6, vol: 0.18 });
        tono(c, o, t + i * 0.09, { f: f * 2, dur: 0.4, vol: 0.05 });
      });
      tono(c, o, t + 0.5, { f: 2637, dur: 0.9, vol: 0.07 });
    },
    tic(c, o, t) {                                        // toque pequeño de interfaz
      golpe(c, o, t, { f: 3000, q: 2, dur: 0.02, vol: 0.12 });
      tono(c, o, t, { f: 2200, dur: 0.03, vol: 0.12 });
    },
  };

  function tocar(nombre, opciones) {
    if (!efectos) return;
    const c = despertar();
    const f = SONIDOS[nombre];
    if (!c || !f) return;
    try { f(c, busEfectos, c.currentTime + 0.01, opciones || {}); } catch (e) { /* sin sonido */ }
  }

  /* ---------- motor del cohete: ruido grave continuo que sube con el multiplicador ---------- */
  const motor = {
    nodos: null,
    iniciar() {
      if (!efectos || this.nodos) return;
      const c = despertar();
      if (!c) return;
      try {
        const ruido = c.createBufferSource();
        ruido.buffer = bufferRuido(c);
        ruido.loop = true;
        const filtro = c.createBiquadFilter();
        filtro.type = "lowpass";
        filtro.frequency.value = 300;
        const osc = c.createOscillator();
        osc.type = "sawtooth";
        osc.frequency.value = 55;
        const gOsc = c.createGain();
        gOsc.gain.value = 0.25;
        const g = c.createGain();
        g.gain.setValueAtTime(0.0001, c.currentTime);
        g.gain.exponentialRampToValueAtTime(0.14, c.currentTime + 0.5);
        ruido.connect(filtro);
        osc.connect(gOsc);
        gOsc.connect(filtro);
        filtro.connect(g);
        g.connect(busEfectos);
        ruido.start();
        osc.start();
        this.nodos = { ruido, osc, filtro, g };
      } catch (e) { this.nodos = null; }
    },
    ajustar(multiplicador) {
      if (!this.nodos || !ctx) return;
      const subida = Math.log2(Math.max(1, multiplicador));
      const t = ctx.currentTime;
      this.nodos.osc.frequency.setTargetAtTime(55 + 30 * subida, t, 0.12);
      this.nodos.filtro.frequency.setTargetAtTime(300 + 500 * subida, t, 0.12);
    },
    detener() {
      const n = this.nodos;
      if (!n || !ctx) return;
      this.nodos = null;
      try {
        const t = ctx.currentTime;
        n.g.gain.cancelScheduledValues(t);
        n.g.gain.setValueAtTime(Math.max(n.g.gain.value, 0.0001), t);
        n.g.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
        n.ruido.stop(t + 0.2);
        n.osc.stop(t + 0.2);
      } catch (e) { /* ya estaba parado */ }
    },
  };

  /* ---------- música: acordes suaves y notas sueltas, sin repetirse igual ---------- */
  const ACORDES = [                      // quintas abiertas, como un acompañamiento de koto
    [220.0, 329.63, 440.0],
    [146.83, 220.0, 293.66],
    [174.61, 220.0, 349.23],
    [164.81, 220.0, 329.63],
  ];
  const ESCALA = [440.0, 466.16, 587.33, 659.25, 698.46, 880.0];   // escala japonesa «in»: la, si♭, re, mi, fa
  const DURACION_COMPAS = 3.6;
  const planMusica = { reloj: null, proximo: 0, compas: 0 };
  let fuerza = 0;                        // 0 normal, 1 y 2: con racha entran los tambores

  function programarCompas(c, t, n) {
    for (let x = 0; fuerza && x < DURACION_COMPAS; x += [0.6, 0.3, 0.225][fuerza - 1]) {
      tono(c, busMusica, t + x, { f: 120, f2: 55, dur: 0.18, vol: 0.09 + 0.03 * fuerza, ataque: 0.004 });
    }
    ACORDES[n % ACORDES.length].forEach((f) => {
      const osc = c.createOscillator();
      osc.type = "triangle";
      osc.frequency.value = f;
      const filtro = c.createBiquadFilter();
      filtro.type = "lowpass";
      filtro.frequency.value = 1200;
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.045, t + 0.9);
      g.gain.setValueAtTime(0.045, t + DURACION_COMPAS - 0.3);
      g.gain.exponentialRampToValueAtTime(0.0001, t + DURACION_COMPAS + 1.2);
      osc.connect(filtro);
      filtro.connect(g);
      g.connect(busMusica);
      osc.start(t);
      osc.stop(t + DURACION_COMPAS + 1.3);
    });
    let x = 0.4;
    while (x < DURACION_COMPAS - 0.5) {
      if (Math.random() < 0.55) {
        const f = ESCALA[Math.floor(Math.random() * ESCALA.length)];
        tono(c, busMusica, t + x, { f, dur: 1.1, vol: 0.03, ataque: 0.01 });
        tono(c, busMusica, t + x + 0.28, { f, dur: 0.8, vol: 0.012, ataque: 0.01 });   // eco
      }
      x += 0.55 * (1 + Math.floor(Math.random() * 3));
    }
  }

  function programarMusica() {
    if (!ctx) return;
    while (planMusica.proximo < ctx.currentTime + 0.8) {
      programarCompas(ctx, planMusica.proximo, planMusica.compas++);
      planMusica.proximo += DURACION_COMPAS;
    }
  }

  function aplicarMusica() {
    const c = musica ? despertar() : ctx;
    if (!c || !busMusica) return;
    const t = c.currentTime;
    if (musica) {
      busMusica.gain.setTargetAtTime(VOLUMEN_MUSICA, t, 0.3);
      if (!planMusica.reloj) {
        planMusica.proximo = Math.max(planMusica.proximo, t + 0.1);
        programarMusica();
        planMusica.reloj = setInterval(programarMusica, 150);
      }
    } else {
      busMusica.gain.setTargetAtTime(0, t, 0.25);
      clearInterval(planMusica.reloj);
      planMusica.reloj = null;
    }
  }

  /* ---------- arranque: la primera pulsación despierta el audio ---------- */
  function desbloquear() {
    despertar();
    if (musica) aplicarMusica();
  }
  if (typeof document !== "undefined") {
    ["pointerdown", "keydown"].forEach((tipo) =>
      document.addEventListener(tipo, desbloquear, { once: true, capture: true }));
    document.addEventListener("visibilitychange", () => {   // en segundo plano, silencio total
      if (!ctx) return;
      if (document.hidden) ctx.suspend().catch(() => {});
      else if (efectos || musica) ctx.resume().catch(() => {});
    });
  }

  /* ---------- para las pruebas: genera un efecto sin altavoces y devuelve las muestras ---------- */
  async function renderizar(nombre, opciones, segundos) {
    const Fuera = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const tasa = 44100;
    const c = new Fuera(1, Math.ceil(tasa * (segundos || 3)), tasa);
    const cadena = crearCadena(c);
    SONIDOS[nombre](c, cadena.efectos, 0.01, opciones || {});
    const buffer = await c.startRendering();
    return buffer.getChannelData(0);
  }

  return {
    intensidad(n) { fuerza = n; },
    tocar,
    motor,
    despertar,
    nombres: Object.keys(SONIDOS),
    renderizar,
    estado: () => ({ efectos, musica }),
    alternarEfectos() {
      efectos = !efectos;
      guardar("casino.sonido", efectos);
      if (efectos) tocar("tic"); else motor.detener();
      return efectos;
    },
    alternarMusica() {
      musica = !musica;
      guardar("casino.musica", musica);
      aplicarMusica();
      return musica;
    },
  };
})();
