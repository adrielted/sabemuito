// Máquina da Pepita (03/12): veio do laboratório (lab-maquina.html), aprovado pelo Adriel.
// - buraco "B + C": borda quebrada com lábio de terra, sulcos em espiral da broca e torrões presos na parede
// - broca desenhada em código: a espiral corre para baixo (gira de verdade), acelera e desacelera
// - calor: a ponta fica cor de cobre e depois incandescente; sobe com o quanto cavou na descida e esfria parada
// - tremida de motor (aleatória e rápida) + partículas: terra, poeira e faíscas (mais faíscas na rocha)
window.Maquina = (() => {
  const TILE = 480;   // o buraco é uma faixa que se repete na vertical sem emenda

  function ruido(seed, amp) {   // soma de senos com frequências inteiras → fecha certinho no fim da faixa
    let s = seed; const r = () => (s = (s * 9301 + 49297) % 233280) / 233280;
    const ondas = [[2, 1], [3, .7], [5, .5], [9, .35], [14, .25], [23, .15]].map(([f, a]) => [f, a, r() * 6.283]);
    return y => amp * ondas.reduce((t, [f, a, ph]) => t + a * Math.sin(f * 6.283 * y / TILE + ph), 0) / 2.1;
  }
  const caminho = ({ pe, pd }) =>
    "M" + pe.map(([x, y]) => `${x.toFixed(1)},${y}`).join("L") + "L" + pd.slice().reverse().map(([x, y]) => `${x.toFixed(1)},${y}`).join("L") + "Z";

  // L = largura do buraco em px; devolve a imagem (url) e a largura total com a margem do lábio
  function tunel(L) {
    const M = 14, W = L + M * 2, e = ruido(41, 9), d = ruido(118, 9), pe = [], pd = [];
    for (let y = 0; y <= TILE; y += 6) { pe.push([e(y), y]); pd.push([L - d(y), y]); }
    const sh = dx => ({ pe: pe.map(([x, y]) => [x + M + dx, y]), pd: pd.map(([x, y]) => [x + M - dx, y]) });
    let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${TILE}" viewBox="0 0 ${W} ${TILE}">
    <defs>
      <linearGradient id="fundo" x1="0" x2="1"><stop offset="0" stop-color="#1e0f07" stop-opacity=".5"/><stop offset=".5" stop-color="#160a04" stop-opacity=".68"/><stop offset="1" stop-color="#1e0f07" stop-opacity=".55"/></linearGradient>
      <linearGradient id="parede" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity=".5"/><stop offset=".2" stop-color="#000" stop-opacity="0"/><stop offset=".84" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".6"/></linearGradient>
    </defs>`;
    s += `<path d="${caminho(sh(-3.5))}" fill="#c9a27a" fill-opacity=".55"/>`;   // lábio de terra amassada
    s += `<path d="${caminho(sh(-1.2))}" fill="#3a2416" fill-opacity=".9"/>`;    // risco escuro da quebra
    s += `<path d="${caminho(sh(0))}" fill="url(#fundo)"/><path d="${caminho(sh(0))}" fill="url(#parede)"/>`;
    for (let y = -40; y < TILE + 40; y += 40) {                                   // sulcos em espiral (B)
      s += `<path d="M${M + 3},${y} Q${M + L * .45},${y + 26} ${M + L - 3},${y + 22}" fill="none" stroke="#e0bc94" stroke-opacity=".13" stroke-width="2.4" stroke-linecap="round"/>`;
      s += `<path d="M${M + 3},${y + 3} Q${M + L * .45},${y + 29} ${M + L - 3},${y + 25}" fill="none" stroke="#000" stroke-opacity=".22" stroke-width="2.6" stroke-linecap="round"/>`;
    }
    let k = 3; const r = () => (k = (k * 9301 + 49297) % 233280) / 233280;     // torrões e pedrinhas presos (C)
    for (let i = 0; i < 26; i++) {
      const y = r() * TILE, esq = r() < .5, raio = 2.5 + r() * 6;
      const x = esq ? M + e(y) + raio * .3 : M + L - d(y) - raio * .3;
      const pts = Array.from({ length: 7 }, (_, j) => { const a = j / 7 * 6.283, rr = raio * (.7 + r() * .45); return `${(x + Math.cos(a) * rr * 1.2).toFixed(1)},${(y + Math.sin(a) * rr).toFixed(1)}`; }).join(" ");
      const cor = r() < .35 ? "#8d8478" : r() < .5 ? "#6b4a30" : "#a57a52";
      s += `<polygon points="${pts}" fill="${cor}"/><polygon points="${pts}" fill="#000" fill-opacity=".25" transform="translate(0 ${raio * .35})"/>`;
      s += `<polygon points="${pts}" fill="${cor}" transform="translate(0 -.8)"/>`;
    }
    s += `</svg>`;
    return { url: `url("data:image/svg+xml,${encodeURIComponent(s)}")`, W };
  }

  // broca: cone com faixas em espiral que correm para baixo; camadas de calor por cima
  function broca() {
    const faixas = [];
    for (let y = -80; y < 130; y += 22)
      faixas.push(`<path d="M-5,${y} Q45,${y + 24} 105,${y + 22} L105,${y + 33} Q45,${y + 35} -5,${y + 11} Z" fill="#d7c9bc"/>`);
    return `<svg class="broca" viewBox="0 0 100 106" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <clipPath id="br-cone"><path d="M4,12 L96,12 L54,101 Q50,108 46,101 Z"/></clipPath>
        <linearGradient id="br-cil" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity=".28"/><stop offset=".35" stop-color="#fff" stop-opacity="0"/><stop offset=".7" stop-color="#000" stop-opacity=".1"/><stop offset="1" stop-color="#000" stop-opacity=".38"/></linearGradient>
        <linearGradient id="br-quente" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ffe08a"/><stop offset=".14" stop-color="#ff7b22"/><stop offset=".45" stop-color="#c8461c" stop-opacity=".75"/><stop offset=".85" stop-color="#8a2a12" stop-opacity="0"/></linearGradient>
        <radialGradient id="br-brilho" cy=".9" r=".6"><stop offset="0" stop-color="#ffb347" stop-opacity=".9"/><stop offset="1" stop-color="#ff5a1f" stop-opacity="0"/></radialGradient>
      </defs>
      <ellipse class="aura" cx="50" cy="98" rx="46" ry="30" fill="url(#br-brilho)" opacity="0"/>
      <g clip-path="url(#br-cone)">
        <rect x="0" y="0" width="100" height="110" fill="#9d8676"/>
        <g class="espiral">${faixas.join("")}</g>
        <rect class="calor" x="0" y="0" width="100" height="110" fill="url(#br-quente)" opacity="0"/>
        <rect class="calor2" x="0" y="0" width="100" height="110" fill="url(#br-quente)" opacity="0" style="mix-blend-mode:screen"/>
        <rect x="0" y="0" width="100" height="110" fill="url(#br-cil)"/>
      </g>
      <rect x="0" y="0" width="100" height="14" rx="7" fill="#87491f"/><rect x="3" y="2" width="94" height="4" rx="2" fill="#a8622f"/>
    </svg>`;
  }

  // motor: liga/desliga, calor, tremida e partículas. "maquina" já tem a broca; o canvas vai na "cena"
  function motor(maquina, cena) {
    const calmo = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
    const g = maquina.querySelector(".maq-g"), aura = maquina.querySelector(".aura");
    const [c1, c2] = maquina.querySelectorAll(".calor, .calor2");
    const gira = maquina.querySelector(".espiral").animate([{ transform: "translateY(0)" }, { transform: "translateY(22px)" }], { duration: 260, iterations: Infinity });
    gira.playbackRate = 0;
    const cv = document.createElement("canvas"); cv.className = "particulas"; cena.appendChild(cv);
    const ctx = cv.getContext("2d");
    const torroes = [1, 2, 3].map(i => Object.assign(new Image(), { src: `img/mascote/torrao${i}.webp` }));
    const st = { cavando: false, calor: 0, de: 0, alvo: 0, t0: 0, dur: 1, rocha: false, part: [] };

    function emite(tx, ty, sc) {
      const R = Math.random;
      if (R() < .7) {
        const lado = R() < .5 ? -1 : 1;
        st.part.push({ t: "terra", x: tx + lado * (8 + R() * 14) * sc, y: ty - 6 * sc, vx: lado * (60 + R() * 170) * sc, vy: -(120 + R() * 260) * sc,
          r: R() * 6, vr: (R() - .5) * 14, s: (8 + R() * 11) * sc, img: torroes[Math.floor(R() * 3)], vida: 0, max: .8 + R() * .4, pedra: st.rocha && R() < .6 });
      }
      if (R() < .45) {
        const lado = R() < .5 ? -1 : 1;
        st.part.push({ t: "poeira", x: tx + lado * (10 + R() * 30) * sc, y: ty - R() * 20 * sc, vx: lado * (20 + R() * 50) * sc, vy: -(10 + R() * 40) * sc,
          s: (10 + R() * 14) * sc, vida: 0, max: .9 + R() * .6, cor: st.rocha ? "180,170,160" : "196,160,118" });
      }
      if (R() < (st.rocha ? .9 : .35)) {
        for (let k = 0; k < 2; k++) {
          const lado = R() < .5 ? -1 : 1, v = (250 + R() * 380) * sc, a = -Math.PI / 2 + lado * (.5 + R() * .9);
          st.part.push({ t: "faisca", x: tx + lado * 6 * sc, y: ty + 2 * sc, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vida: 0, max: .25 + R() * .3 });
        }
      }
    }
    function desenha(dt) {
      const W = cv.clientWidth, H = cv.clientHeight, dpr = Math.min(2, devicePixelRatio || 1);
      if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
      if (st.cavando && !calmo()) {
        // a câmera pode aproximar (scale na cena): passa da tela para o desenho do canvas dividindo pelo zoom
        const m = maquina.getBoundingClientRect(), c = cena.getBoundingClientRect(), z = c.width / (cena.offsetWidth || c.width), sc = m.width / 200 / z;
        for (let k = 0; k < 2; k++) emite((m.left - c.left + m.width / 2) / z, (m.top - c.top + m.height * .97) / z, sc);
      }
      st.part = st.part.filter(q => (q.vida += dt) < q.max);
      for (const q of st.part) {
        const f = q.vida / q.max;
        if (q.t === "terra") {
          q.vy += 900 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.r += q.vr * dt;
          ctx.save(); ctx.globalAlpha = 1 - f * f; ctx.translate(q.x, q.y); ctx.rotate(q.r);
          if (q.pedra) { ctx.fillStyle = "#8f877d"; ctx.beginPath(); ctx.moveTo(-q.s / 2, 0); ctx.lineTo(0, -q.s / 2.4); ctx.lineTo(q.s / 2, -1); ctx.lineTo(q.s / 3, q.s / 3); ctx.lineTo(-q.s / 3, q.s / 3); ctx.fill(); }
          else ctx.drawImage(q.img, -q.s / 2, -q.s * .37, q.s, q.s * .74);
          ctx.restore();
        } else if (q.t === "poeira") {
          q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= .97; const r = q.s * (1 + f * 1.8);
          const gr = ctx.createRadialGradient(q.x, q.y, 0, q.x, q.y, r);
          gr.addColorStop(0, `rgba(${q.cor},${.42 * (1 - f)})`); gr.addColorStop(1, `rgba(${q.cor},0)`);
          ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(q.x, q.y, r, 0, 6.283); ctx.fill();
        } else {
          const x0 = q.x, y0 = q.y; q.vy += 700 * dt; q.x += q.vx * dt; q.y += q.vy * dt;
          ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.lineCap = "round";
          ctx.strokeStyle = `rgba(255,${200 - f * 120},${90 - f * 80},${1 - f})`; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(x0 - q.vx * .02, y0 - q.vy * .02); ctx.lineTo(q.x, q.y); ctx.stroke(); ctx.restore();
        }
      }
    }

    let ant = performance.now();
    function quadro(agora) {
      const dt = Math.min(.05, (agora - ant) / 1000); ant = agora;
      // calor: na descida sobe em linha até o alvo; parada, esfria (de 1 a 0 em ~4 s)
      if (st.cavando) st.calor = st.de + (st.alvo - st.de) * Math.min(1, (agora - st.t0) / st.dur);
      else st.calor = Math.max(0, st.calor - dt / 4);
      const c = st.calor;
      // giro sobe e desce suave (arranca e desacelera em vez de ligar/desligar)
      gira.playbackRate += ((st.cavando ? 1 : 0) - gira.playbackRate) * Math.min(1, dt * (st.cavando ? 3 : 1.6));
      const v = gira.playbackRate;
      if (calmo() || v < .01) { g.style.translate = ""; g.style.rotate = ""; }
      else {   // trepidação de motor: aleatória, rápida e pequena, com um leve balanço
        const R = () => Math.random() * 2 - 1, sc = maquina.offsetWidth / 200;
        g.style.translate = `${R() * 1.6 * v * sc}px ${R() * 1.2 * v * sc}px`;
        g.style.rotate = Math.sin(agora / 140) * 1.1 * v + "deg";
      }
      c1.setAttribute("opacity", Math.min(1, c * 1.1).toFixed(2));
      c2.setAttribute("opacity", (Math.max(0, c - .5) * 1.2).toFixed(2));
      aura.setAttribute("opacity", (Math.max(0, c - .35) * 1.4 * (.85 + Math.random() * .15)).toFixed(2));
      desenha(dt);
      requestAnimationFrame(quadro);
    }
    requestAnimationFrame(quadro);

    return {
      // calor (0 a 1) que a broca alcança no fim desta descida, que dura "dur" ms
      liga(calor, dur) { st.de = st.calor; st.alvo = Math.max(st.calor, calor); st.t0 = performance.now(); st.dur = Math.max(1, dur); st.cavando = true; },
      desliga() { st.cavando = false; },
      set rocha(b) { st.rocha = b; },
    };
  }

  return { tunel, broca, motor };
})();
