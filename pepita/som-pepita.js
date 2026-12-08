// Pepita: sons próprios (08/12/2026), escolhidos no lab-sons.html (só no cofre).
// Tudo sintetizado na hora com Web Audio: terra, pedra, metal, sino e cristal, com eco de caverna.
// Carrega DEPOIS do ../som.js e troca o window.Som só nesta página (o Preço e o Onde continuam com o som.js).
// O botão de ligar/desligar continua no som.js; aqui só lemos a mesma chave do localStorage.
(() => {
  const CHAVE = "sabemuito-som", VOL = 0.9, ECO = 0.7;
  const ligado = () => localStorage.getItem(CHAVE) !== "0";
  const R = Math.random;
  let ctx = null, mestre, ecoIn, RUIDO, T0 = 0;

  // ---------- motor de áudio ----------
  function impulso(c, seg, queda) {   // resposta de "caverna": ruído que morre devagar
    const n = Math.floor(c.sampleRate * seg), b = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = (R() * 2 - 1) * Math.pow(1 - i / n, queda); }
    return b;
  }
  function audio() {
    if (!ctx) {
      const A = window.AudioContext || window.webkitAudioContext; if (!A) return null;
      ctx = new A();
      const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
      mestre = ctx.createGain(); mestre.gain.value = VOL; mestre.connect(comp).connect(ctx.destination);
      ecoIn = ctx.createConvolver(); ecoIn.buffer = impulso(ctx, 2.4, 2.6);
      const escuro = ctx.createBiquadFilter(); escuro.type = "lowpass"; escuro.frequency.value = 3200;
      const ecoOut = ctx.createGain(); ecoOut.gain.value = ECO;
      ecoIn.connect(escuro).connect(ecoOut).connect(mestre);
      RUIDO = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = RUIDO.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = R() * 2 - 1;
    }
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }
  const saida = (no, eco) => { no.connect(mestre); if (eco > 0) { const s = ctx.createGain(); s.gain.value = eco; no.connect(s); s.connect(ecoIn); } };
  const env = (g, t, vol, ataque, dur) => {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(vol, 0.0002), t + ataque);
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(dur, ataque + 0.01));
  };
  function tom(f, t, dur, o = {}) {
    const { tipo = "sine", vol = 0.2, ate = null, ataque = 0.004, eco = 0.25 } = o;
    const T = T0 + t, os = ctx.createOscillator(), g = ctx.createGain();
    os.type = tipo; os.frequency.setValueAtTime(f, T);
    if (ate) os.frequency.exponentialRampToValueAtTime(ate, T + dur);
    env(g, T, vol, ataque, dur); os.connect(g); saida(g, eco);
    os.start(T); os.stop(T + dur + 0.05);
  }
  function ruido(t, dur, o = {}) {
    const { vol = 0.2, tipo = "bandpass", f = 1000, Q = 1, ate = null, ataque = 0.003, eco = 0.25 } = o;
    const T = T0 + t, src = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = RUIDO; fl.type = tipo; fl.frequency.setValueAtTime(f, T); fl.Q.value = Q;
    if (ate) fl.frequency.exponentialRampToValueAtTime(ate, T + dur);
    env(g, T, vol, ataque, dur); src.connect(fl).connect(g); saida(g, eco);
    src.start(T, R() * 1.5); src.stop(T + dur + 0.05);
  }
  const BARRA   = [[1, 1, 1], [2.76, .45, .55], [5.4, .22, .32], [8.93, .1, .2]];
  const SINO    = [[1, 1, 1], [2, .5, .7], [2.4, .3, .6], [3, .28, .5], [4.5, .14, .3], [.5, .22, 1.2]];
  const CRISTAL = [[1, 1, 1], [2.32, .35, .6], [4.25, .2, .4], [6.63, .12, .3]];
  const sino = (f, t, dur, o = {}) => { const { vol = 0.15, parc = BARRA, eco = 0.45 } = o; parc.forEach(([r, a, d]) => tom(f * r, t, dur * d, { vol: vol * a, ataque: 0.002, eco })); };
  function fm(f, t, dur, o = {}) {
    const { razao = 1.41, indice = 3, vol = 0.18, eco = 0.3 } = o;
    const T = T0 + t, car = ctx.createOscillator(), mod = ctx.createOscillator(), mg = ctx.createGain(), g = ctx.createGain();
    car.frequency.value = f; mod.frequency.value = f * razao;
    mg.gain.setValueAtTime(f * indice, T); mg.gain.exponentialRampToValueAtTime(f * indice * 0.02, T + dur);
    mod.connect(mg).connect(car.frequency);
    env(g, T, vol, 0.002, dur); car.connect(g); saida(g, eco);
    car.start(T); mod.start(T); car.stop(T + dur + 0.05); mod.stop(T + dur + 0.05);
  }
  function vibra(f, t, dur, vol = 0.15, eco = 0.35) {   // vibrafone: nota quente com tremor de volume
    const T = T0 + t, os = ctx.createOscillator(), g = ctx.createGain(), trem = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
    os.frequency.value = f; trem.gain.value = 0.75; lfo.frequency.value = 5.5; lg.gain.value = 0.25; lfo.connect(lg).connect(trem.gain);
    env(g, T, vol, 0.004, dur); os.connect(trem).connect(g); saida(g, eco);
    os.start(T); lfo.start(T); os.stop(T + dur + 0.05); lfo.stop(T + dur + 0.05);
    tom(f * 4, t, 0.12, { vol: vol * 0.15, eco });
  }
  function pedrinhas(t, n, o = {}) {
    const { f = 2600, vol = 0.25, esp = 0.045, eco = 0.2 } = o;
    let tt = t;
    for (let i = 0; i < n; i++) {
      const v = vol * (1 - i / n * 0.7);
      ruido(tt, 0.035, { f: f * (0.6 + R() * 0.9), Q: 8, vol: v, eco });
      tom(f * 0.35 * (0.8 + R() * 0.5), tt, 0.03, { vol: v * 0.3, eco });
      tt += esp * (0.4 + R() * 1.2);
    }
  }
  const brilho = (t, dur, n, vol = 0.04) => { for (let i = 0; i < n; i++) tom(3000 + R() * 4500, t + R() * dur, 0.06 + R() * 0.1, { vol, eco: 0.6 }); };
  function baque(t, o = {}) {
    const { f = 90, vol = 0.45, dur = 0.25, eco = 0.15 } = o;
    tom(f, t, dur, { vol, ate: f * 0.5, eco });
    ruido(t, dur * 0.8, { tipo: "lowpass", f: 520, ate: 150, vol: vol * 0.6, eco });
  }
  function motor(t, dur, vol = 0.11, base = 55) {   // a máquina: serra grave com tremor + terra sendo moída
    const T = T0 + t, fim = Math.max(dur, 0.5);
    const os = ctx.createOscillator(), lp = ctx.createBiquadFilter(), trem = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain(), g = ctx.createGain();
    os.type = "sawtooth"; os.frequency.setValueAtTime(base * 0.6, T); os.frequency.exponentialRampToValueAtTime(base, T + 0.45);
    lp.type = "lowpass"; lp.frequency.value = 380;
    trem.gain.value = 0.6; lfo.frequency.value = 9; lg.gain.value = 0.4; lfo.connect(lg).connect(trem.gain);
    g.gain.setValueAtTime(0.0001, T); g.gain.exponentialRampToValueAtTime(vol, T + 0.15);
    g.gain.setValueAtTime(vol, T + fim - 0.25); g.gain.exponentialRampToValueAtTime(0.0001, T + fim);
    os.connect(lp).connect(trem).connect(g); saida(g, 0.15);
    os.start(T); lfo.start(T); os.stop(T + fim + 0.05); lfo.stop(T + fim + 0.05);
    const src = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), g2 = ctx.createGain(), l2 = ctx.createOscillator(), lg2 = ctx.createGain(), tr2 = ctx.createGain();
    src.buffer = RUIDO; src.loop = true; bp.type = "bandpass"; bp.frequency.value = 800; bp.Q.value = 1.2;
    tr2.gain.value = 0.5; l2.frequency.value = 13; lg2.gain.value = 0.5; l2.connect(lg2).connect(tr2.gain);
    g2.gain.setValueAtTime(0.0001, T); g2.gain.exponentialRampToValueAtTime(vol * 0.9, T + 0.3);
    g2.gain.setValueAtTime(vol * 0.9, T + fim - 0.25); g2.gain.exponentialRampToValueAtTime(0.0001, T + fim);
    src.connect(bp).connect(tr2).connect(g2); saida(g2, 0.2);
    src.start(T); l2.start(T); src.stop(T + fim + 0.05); l2.stop(T + fim + 0.05);
  }
  const chip = (f, t, dur, vol = 0.06, tipo = "square") => tom(f, t, dur, { tipo, vol, ataque: 0.001, eco: 0.05 });
  const hz = s => 523.25 * Math.pow(2, s / 12);   // semitons a partir do dó 5
  const PENTA = [0, 2, 4, 7, 9];

  // ---------- os sons escolhidos (letra = versão do laboratório) ----------
  const NIVEL = [
    // 0 só terra (B): terra + "uó-uó" grave abafado
    () => { ruido(0, 0.35, { tipo: "lowpass", f: 600, ate: 200, vol: 0.35 }); tom(196, 0.05, 0.25, { tipo: "triangle", vol: 0.2, ate: 180 }); tom(165, 0.32, 0.5, { tipo: "triangle", vol: 0.2, ate: 120 }); },
    // 1 cascalho (B): duas pedras batendo, tlec-tlec
    () => [0, 0.14].forEach((t, i) => { tom(1100 + i * 200, t, 0.05, { vol: 0.28 }); ruido(t, 0.04, { f: 3500, Q: 5, vol: 0.3 }); }),
    // 2 carvão (B): tum-tum quente, de madeira grave
    () => [[-12, 0], [-8, 0.13]].forEach(([s, t]) => { tom(hz(s), t, 0.4, { vol: 0.28, eco: 0.3 }); tom(hz(s) * 4, t, 0.07, { vol: 0.06 }); }),
    // 3 cobre (B, 2ª rodada): tigela de cobre
    () => COBRE[qual("n3")](),
    // 4 prata (A): sino limpo subindo
    () => { sino(hz(7), 0, 1.2, { vol: 0.16 }); sino(hz(12), 0.1, 1.6, { vol: 0.16 }); },
    // 5 ouro (A): arpejo de sino + cristal com cintilado
    () => { [0, 4, 7, 12].forEach((s, i) => sino(hz(s + 12), i * 0.08, 0.6, { vol: 0.12 })); sino(hz(24), 0.32, 2, { parc: CRISTAL, vol: 0.14 }); brilho(0.3, 1.2, 14); },
    // 6 pepita (B): subida mágica e explosão de cristal
    () => { ruido(0, 0.75, { f: 300, ate: 6000, Q: 3, vol: 0.14, ataque: 0.6 }); tom(200, 0, 0.75, { tipo: "triangle", vol: 0.06, ate: 800, ataque: 0.6 });
      baque(0.75, { f: 70, vol: 0.4, dur: 0.5, eco: 0.5 }); [12, 16, 19, 24].forEach(s => sino(hz(s), 0.75, 2.6, { parc: CRISTAL, vol: 0.11 })); brilho(0.8, 1.6, 22); },
  ];
  const toca = fn => { if (!ligado()) return; try { if (!audio()) return; T0 = ctx.currentTime + 0.02; fn(); } catch (e) {} };

  // ---------- começo, contagem, envio e cobre: as 3 versões do laboratório ficam aqui; ESCOLHA diz qual vale ----------
  const ESCOLHA = { comeca: "A", conta: "A", enviar: "A", n3: "B" };   // fechado com o Adriel em 08/12
  const qual = id => ESCOLHA[id];
  const COBRE = {
    A: () => { [0, .16, .28, .36, .42, .46].forEach((t, i) => fm(980 + i * 15, t, .18 - i * .02, { razao: 2.4, indice: 1.6, vol: .14 * (1 - i * .14), eco: .25 })); },   // Moeda de cobre caindo e quicando na pedra.
    B: () => { [[1, 1, 1], [2.71, .35, .5], [5.1, .12, .3]].forEach(([r, a, d]) => tom(392 * r, 0, 1.1 * d, { vol: .16 * a, ataque: .01, eco: .4 })); tom(196, 0, .15, { vol: .1, eco: .1 }); },   // Tigela de cobre: um 'bonnng' quente e curto.
    C: () => { vibra(hz(0), 0, .7, .16); vibra(hz(4), .13, .9, .16); },   // Vibrafone: duas notas quentes (fica entre o tum do carvão e o sino da prata).
  };
  const VAR = {
    comeca: {   // [no clique, quando o tatu cai dentro da máquina]
      A: [() => tom(260, 0.12, 0.24, { tipo: "triangle", vol: 0.16, ate: 640, eco: 0.2 }),                       // boing do pulo
          () => { fm(420, 0, 0.35, { razao: 2.7, indice: 3, vol: 0.14 }); baque(0, { f: 95, vol: 0.25, dur: 0.15 }); }],   // tunc metálico
      B: [() => { fm(2000, 0, 0.25, { indice: 3, vol: 0.1 }); [0, 4, 7, 12].forEach((s, i) => sino(hz(s), 0.06 + i * 0.06, i === 3 ? 1.2 : 0.4, { vol: 0.11 })); },
          () => baque(0, { f: 95, vol: 0.22, dur: 0.15 })],
      C: [() => tom(200, 0.1, 0.22, { tipo: "square", vol: 0.05, ate: 800, ataque: 0.001, eco: 0.05 }),
          () => { chip(hz(-12), 0, 0.06, 0.06); chip(hz(0), 0.06, 0.08, 0.05); }],
    },
    conta: {    // n = 3, 2, 1; o "vai" é o som da pergunta logo depois
      A: () => { tom(660, 0, 0.13, { vol: 0.13, eco: 0.15 }); tom(660, 0, 0.13, { tipo: "triangle", vol: 0.08, eco: 0.15 }); },
      B: n => sino(hz([4, 2, 0][n - 1]), 0, 0.4, { vol: 0.12, eco: 0.3 }),
      C: () => chip(440, 0, 0.13, 0.055),
    },
    enviar: {   // resposta aceita (3ª rodada: discreto e grave)
      A: () => { tom(150, 0, 0.14, { vol: 0.2, ate: 95, eco: 0.1 }); ruido(0, 0.08, { tipo: "lowpass", f: 800, ate: 300, vol: 0.1, eco: 0.1 }); },
      B: () => { tom(196, 0, 0.12, { vol: 0.2, eco: 0.15 }); tom(784, 0, 0.03, { vol: 0.03 }); },
      C: () => { ruido(0, 0.22, { tipo: "lowpass", f: 1200, ate: 200, vol: 0.14, eco: 0.15 }); tom(110, 0, 0.15, { vol: 0.12, eco: 0.1 }); },
    },
    vai: {      // o "GO" depois do 3, 2, 1 (combina com a versão da contagem): mesmo timbre, uma oitava acima e longo
      A: () => { tom(1320, 0, 0.6, { vol: 0.13, ataque: 0.005, eco: 0.25 }); tom(1320, 0, 0.6, { tipo: "triangle", vol: 0.08, eco: 0.25 }); },
      B: () => [12, 16, 19].forEach(s => sino(hz(s), 0, 1.4, { vol: 0.1, eco: 0.35 })),
      C: () => chip(880, 0, 0.55, 0.055),
    },
  };

  window.Som = {
    comeca: () => toca(VAR.comeca[qual("comeca")][0]),
    pousa: () => toca(VAR.comeca[qual("comeca")][1]),
    conta: n => toca(() => VAR.conta[qual("conta")](n)),
    // a pergunta sempre aparece logo depois da contagem: o som dela é o "GO"
    pergunta: () => toca(VAR.vai[qual("conta")]),
    enviar: () => toca(VAR.enviar[qual("enviar")]),
    // broca descendo (A): motor + moagem pela duração da descida
    broca: seg => toca(() => motor(0, seg, 0.09)),
    // linha de nível (A): toc de madeira no tom da camada, quando a PALAVRA para nela (na descida da broca, só o motor)
    linha: k => toca(() => { const f = 600 * Math.pow(2, PENTA[Math.min(5, Math.max(1, k)) - 1] / 12); tom(f, 0, 0.07, { vol: 0.18, eco: 0.2 }); ruido(0, 0.015, { f: f * 3, Q: 4, vol: 0.08 }); }),
    // o que a broca achou: 0 = só terra ... 6 = pepita
    nivel: n => toca(NIVEL[n] || NIVEL[0]),
    // gema encaixa (C, 8-bit): blip duplo
    encaixe: () => toca(() => { chip(hz(24), 0, 0.04); chip(hz(31), 0.05, 0.08); }),
    // vago / sugestão de grafia (B): toc-toc na pedra
    aviso: () => toca(() => [0, 0.11].forEach(t => { tom(700, t, 0.05, { vol: 0.22 }); ruido(t, 0.02, { f: 2500, Q: 3, vol: 0.12 }); })),
    // palavra que não existe na categoria (não fecha o turno): baquezinho de terra
    terra: () => toca(() => baque(0, { f: 85, vol: 0.3, dur: 0.18 })),
    // clique (A): pedrinha, tic seco
    toque: () => toca(() => { ruido(0, 0.025, { f: 3000, Q: 6, vol: 0.15 }); tom(1400, 0, 0.03, { vol: 0.06 }); }),
    // fim (A e A)
    fim: bom => toca(() => bom
      ? ([[0, 0], [4, .14], [7, .28], [12, .42], [7, .62], [12, .76]].forEach(([s, t]) => sino(hz(s), t, 0.9, { vol: 0.12, eco: 0.6 })),
         [16, 19, 24].forEach(s => sino(hz(s), 0.95, 2.4, { parc: CRISTAL, vol: 0.09 })), brilho(0.95, 1.5, 18))
      : ([[7, 0, .6], [4, .22, .6], [0, .44, 1.4]].forEach(([s, t, d]) => sino(hz(s - 12), t, d, { vol: 0.12, eco: 0.5 })), baque(0.44, { f: 70, vol: 0.2 }))),
  };
})();
