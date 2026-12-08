// Dia e noite na superfície (08/12, esboço aprovado: versoes/pepita-esbocos/dianoite-1.html).
// A pintura da superfície virou "terra.webp" (sem o céu, gerada por 04 - Sistema/imagens/ceu.py).
// O céu (cores, sol, lua, estrelas, nuvens) é desenhado aqui, e o chão é tingido conforme a hora do aparelho do jogador.
// A mudança é contínua: a cena acompanha o relógio minuto a minuto.
// Teste: ?hora=23 (fixa a hora) ou ?hora=rapido (um dia em 40 s).
const Ceu = (() => {
  const FOGO = [0.869, 0.818];
  // [n, x, y, largura] em px da imagem original (1536×1024); a tela do PC mostra mais ou menos de y=290 para baixo
  const NUVENS = [[1, 20, 320, 434], [5, 600, 330, 322], [3, 1090, 300, 437], [4, 520, 470, 236], [2, 180, 570, 132], [6, 1350, 560, 138]];

  // ---------- horas-chave (o resto é interpolado) ----------
  // ceu: topo, meio, perto do horizonte, horizonte · tinta: multiplica o chão (longe, perto) · sat: saturação do chão
  // estrelas, fogo, vaga (vaga-lumes), dia (0 = noite, 1 = dia: areia, aves e planta usam) · nuvem: [brilho, cor, opacidade]
  // brilho: cor e força da luz do sol baixo (amanhecer e entardecer)
  const NOITE = { ceu: ["#060a20", "#0f1739", "#1c2450", "#2c2d5a"], tinta: ["#5b63a3", "#47508c"], sat: .75,
    estrelas: 1, fogo: 1, vaga: 1, dia: 0, nuvem: [.4, "#7078b0", .32], brilho: ["#000000", 0] };
  const DIA = { ceu: ["#6ac4ff", "#9cd4ff", "#e1cfea", "#fecab8"], tinta: ["#ffffff", "#ffffff"], sat: 1,
    estrelas: 0, fogo: 0, vaga: 0, dia: 1, nuvem: [1, "#ffffff", 1], brilho: ["#fff0c0", 0] };
  const CHAVES = [
    [0, NOITE],
    [4.6, NOITE],
    [5.6, { ceu: ["#131b46", "#2d3974", "#6b5b92", "#c88a8e"], tinta: ["#8682b4", "#716f9f"], sat: .8,
      estrelas: .55, fogo: .75, vaga: .4, dia: .2, nuvem: [.6, "#b090c0", .75], brilho: ["#ff9a80", .35] }],
    [6.5, { ceu: ["#5a8ed0", "#a9c4ea", "#f4c5cc", "#ffd09c"], tinta: ["#f2d0dc", "#f0cfc4"], sat: .95,
      estrelas: 0, fogo: .25, vaga: 0, dia: .8, nuvem: [1, "#ffd8d8", 1], brilho: ["#ffc890", .7] }],
    [8.2, DIA],
    [16, DIA],
    [17.6, { ceu: ["#3c6ab6", "#9caed8", "#ffb48e", "#ff8a58"], tinta: ["#ffcfae", "#ffbe8c"], sat: 1.12,
      estrelas: 0, fogo: .2, vaga: 0, dia: .9, nuvem: [1, "#ffc4a0", 1], brilho: ["#ff9a50", .75] }],
    [18.7, { ceu: ["#1b2457", "#463d7a", "#ad5f7d", "#ec7650"], tinta: ["#a47ea4", "#8c6b92"], sat: .9,
      estrelas: .35, fogo: .75, vaga: .3, dia: .35, nuvem: [.62, "#c07890", .8], brilho: ["#ff6a40", .5] }],
    [19.7, NOITE],
    [24, NOITE],
  ];

  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const rgba = (h, a) => { const [r, g, b] = hex(h); return `rgba(${r},${g},${b},${a})`; };
  const mix = (a, b, t) => a + (b - a) * t;
  const mixCor = (a, b, t) => { const x = hex(a), y = hex(b); return "#" + x.map((v, i) => Math.round(mix(v, y[i], t)).toString(16).padStart(2, "0")).join(""); };
  const suave = t => t * t * (3 - 2 * t);
  function estadoEm(h) {
    h = ((h % 24) + 24) % 24;
    let i = 0; while (CHAVES[i + 1][0] < h) i++;
    const [h0, A] = CHAVES[i], [h1, B] = CHAVES[i + 1];
    const t = suave(h1 === h0 ? 0 : (h - h0) / (h1 - h0));
    const r = {};
    for (const k in A) {
      const a = A[k], b = B[k];
      r[k] = typeof a === "number" ? mix(a, b, t) : a.map((v, j) => typeof v === "number" ? mix(v, b[j], t) : mixCor(v, b[j], t));
    }
    return r;
  }

  // hora: a do aparelho; ?hora=N fixa, ?hora=rapido passa o dia em 40 s
  const pedido = new URLSearchParams(location.search).get("hora");
  const inicio = performance.now();
  function hora() {
    if (pedido === "rapido") return (12 + (performance.now() - inicio) / 40000 * 24) % 24;
    if (pedido !== null && !isNaN(+pedido)) return +pedido;
    const d = new Date();
    return d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600;
  }
  const estado = () => estadoEm(hora());

  // sol: nasce à esquerda (~6h), se põe atrás da mesa da direita (~18h20); lua: atravessa de 19h20 a 5h40
  function sol(h) {
    const t = (h - 5.95) / (18.35 - 5.95);
    return t < 0 || t > 1 ? null : { x: mix(.16, .80, t), y: .70 - Math.sin(t * Math.PI) * 1.05 };
  }
  function lua(h) {
    const t = ((h - 19.3 + 24) % 24) / 10.4;
    return t > 1 ? null : { x: mix(.12, .9, t), y: .62 - Math.sin(t * Math.PI) * .5 };
  }

  const carregar = src => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });

  // monta no .quadro da superfície: canvas do céu atrás, canvas do chão por cima da imagem (que fica invisível, só dá o tamanho)
  function montar(quadro, mundo) {
    if (!quadro) return;
    const img = quadro.querySelector("img");
    const ceu = document.createElement("canvas"), chao = document.createElement("canvas");
    ceu.className = "ceu"; chao.className = "chao";
    quadro.prepend(ceu);
    img.after(chao);
    const cx = ceu.getContext("2d"), gx = chao.getContext("2d");
    const parado = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let W = 1, H = 1, terra = null, nuvens = [], ultima = -1, ultimoTopo = "", ultimaNoite = "";
    const estrelas = Array.from({ length: 260 }, () => ({ x: Math.random(), y: Math.pow(Math.random(), 1.4) * .66,
      r: Math.random() < .08 ? 1.6 : Math.random() * .9 + .35, f: Math.random() * 6.28, v: .6 + Math.random() * 2 }));

    function medir() {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      W = quadro.clientWidth || 1; H = quadro.clientHeight || 1;
      for (const [c, g] of [[ceu, cx], [chao, gx]]) { c.width = W * dpr; c.height = H * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0); }
      ultima = -1;
    }

    // chão: pintura sem céu → tinta (multiplicar) → luz do sol baixo → luz da fogueira → recorta pela silhueta e some embaixo
    function pintarChao(e, h) {
      gx.globalCompositeOperation = "source-over";
      gx.clearRect(0, 0, W, H);
      gx.filter = `saturate(${e.sat})`;
      gx.drawImage(terra, 0, 0, W, H);
      gx.filter = "none";
      gx.globalCompositeOperation = "multiply";
      const g = gx.createLinearGradient(0, H * .55, 0, H);
      g.addColorStop(0, e.tinta[0]); g.addColorStop(.35, e.tinta[0]); g.addColorStop(.6, e.tinta[1]); g.addColorStop(1, e.tinta[1]);
      gx.fillStyle = g; gx.fillRect(0, 0, W, H);
      if (e.brilho[1] > .01) {
        const s = sol(h), sx = s ? s.x : (h < 12 ? .16 : .8);
        gx.globalCompositeOperation = "soft-light";
        const r = gx.createRadialGradient(W * sx, H * .7, 0, W * sx, H * .7, W * .7);
        r.addColorStop(0, rgba(e.brilho[0], e.brilho[1] * .9)); r.addColorStop(1, rgba(e.brilho[0], 0));
        gx.fillStyle = r; gx.fillRect(0, 0, W, H);
      }
      if (e.fogo > .01) {
        gx.globalCompositeOperation = "screen";
        const fx = W * FOGO[0], fy = H * FOGO[1];
        const r = gx.createRadialGradient(fx, fy, 0, fx, fy, W * .2);
        r.addColorStop(0, `rgba(255,170,80,${.75 * e.fogo})`); r.addColorStop(.35, `rgba(240,120,50,${.32 * e.fogo})`); r.addColorStop(1, "rgba(200,80,30,0)");
        gx.fillStyle = r; gx.fillRect(0, 0, W, H);
      }
      gx.globalCompositeOperation = "destination-in";
      gx.drawImage(terra, 0, 0, W, H);
      const fim = gx.createLinearGradient(0, H * .96, 0, H);   // a borda de baixo some na terra do subsolo (antes era máscara no CSS)
      fim.addColorStop(0, "#000"); fim.addColorStop(1, "#0000");
      gx.fillStyle = fim; gx.fillRect(0, 0, W, H);   // tem que cobrir tudo: "destination-in" apaga o que fica fora do retângulo
      gx.globalCompositeOperation = "source-over";
    }

    function pintarCeu(e, h, t) {
      const g = cx.createLinearGradient(0, 0, 0, H * .72);
      g.addColorStop(0, e.ceu[0]); g.addColorStop(.55, e.ceu[1]); g.addColorStop(.82, e.ceu[2]); g.addColorStop(1, e.ceu[3]);
      cx.clearRect(0, 0, W, H);
      cx.fillStyle = g; cx.fillRect(0, 0, W, H * .9);   // só até onde o chão já cobre: embaixo aparece a terra do subsolo
      // texto escuro da tela inicial vira claro quando escurece
      const raiz = document.documentElement, noite = e.dia < .45, escurece = e.dia < .98;
      if (noite !== raiz.classList.contains("noite")) raiz.classList.toggle("noite", noite);
      // tatu, máquina, pórtico e o começo do subsolo escurecem junto (CSS usa --noite; v2, 08/12: antes ficavam "acesos")
      if (escurece !== raiz.classList.contains("escurece")) raiz.classList.toggle("escurece", escurece);
      const n = (1 - e.dia).toFixed(3);
      if (n !== ultimaNoite) { raiz.style.setProperty("--noite", n); ultimaNoite = n; }
      // céu acima da imagem (telas altas, câmera): mesma cor do topo
      if (e.ceu[0] !== ultimoTopo && mundo) { mundo.style.setProperty("--ceu-topo", e.ceu[0]); ultimoTopo = e.ceu[0]; }
      if (e.estrelas > .01) {
        const esc = W / 1200;
        for (const s of estrelas) {
          const a = e.estrelas * (1 - s.y / .7) * (parado ? .8 : .55 + .45 * Math.sin(t / 1000 * s.v + s.f));
          cx.fillStyle = `rgba(255,250,235,${a})`;
          cx.beginPath(); cx.arc(s.x * W, s.y * H, s.r * esc, 0, 6.28); cx.fill();
        }
      }
      const s = sol(h);
      if (s) {
        const sx = s.x * W, sy = s.y * H, R = W * .028, f = Math.max(e.brilho[1], .2);
        const halo = cx.createRadialGradient(sx, sy, 0, sx, sy, W * .45);
        halo.addColorStop(0, rgba(e.brilho[0], .85 * f)); halo.addColorStop(.3, rgba(e.brilho[0], .3 * f)); halo.addColorStop(1, rgba(e.brilho[0], 0));
        cx.fillStyle = halo; cx.fillRect(0, 0, W, H * .9);
        const baixo = Math.min(1, Math.max(0, (s.y - .3) / .38));
        const perto = cx.createRadialGradient(sx, sy, R * .8, sx, sy, R * 3.2);
        perto.addColorStop(0, rgba(mixCor("#fff4c0", "#ffb060", baixo), .7)); perto.addColorStop(1, rgba("#ffb060", 0));
        cx.fillStyle = perto; cx.fillRect(sx - R * 4, sy - R * 4, R * 8, R * 8);
        cx.fillStyle = mixCor("#fffbea", "#ffc070", baixo);
        cx.beginPath(); cx.arc(sx, sy, R * (1 + baixo * .25), 0, 6.28); cx.fill();
      }
      const l = lua(h);
      if (l) {
        const lx = l.x * W, ly = l.y * H, R = W * .022;
        const a = Math.min(1, Math.max(0, 1 - e.brilho[1] * 1.6)) * Math.min(1, e.estrelas + .3);
        const halo = cx.createRadialGradient(lx, ly, 0, lx, ly, R * 6);
        halo.addColorStop(0, `rgba(220,230,255,${.22 * a})`); halo.addColorStop(1, "rgba(220,230,255,0)");
        cx.fillStyle = halo; cx.fillRect(lx - R * 6, ly - R * 6, R * 12, R * 12);
        cx.save(); cx.globalAlpha = a;
        cx.beginPath(); cx.arc(lx, ly, R, 0, 6.28); cx.clip();
        cx.fillStyle = "#f4f0dc"; cx.fillRect(lx - R, ly - R, R * 2, R * 2);
        cx.fillStyle = "rgba(170,165,150,.35)";
        [[-.3, -.25, .22], [.25, .15, .16], [-.05, .4, .12]].forEach(([a1, b1, c1]) => { cx.beginPath(); cx.arc(lx + a1 * R, ly + b1 * R, c1 * R, 0, 6.28); cx.fill(); });
        cx.globalCompositeOperation = "multiply";
        const sombra = cx.createRadialGradient(lx + R * .55, ly - R * .2, R * .6, lx + R * .55, ly - R * .2, R * 1.05);
        sombra.addColorStop(0, "rgba(40,45,80,.85)"); sombra.addColorStop(1, "rgba(40,45,80,0)");
        cx.fillStyle = sombra; cx.fillRect(lx - R, ly - R, R * 2, R * 2);
        cx.restore();
      }
      // nuvens derivando devagar (antes era animação no CSS, 80 s ida e volta)
      cx.filter = `brightness(${e.nuvem[0]})`;
      cx.globalAlpha = e.nuvem[2];
      NUVENS.forEach(([n, x, y, w], i) => {
        const c = nuvens[n - 1]; if (!c) return;
        const dx = parado ? 0 : Math.sin(t / 80000 * Math.PI + i * 1.3) * W * .02;
        const ww = w / 1536 * W;
        cx.drawImage(c, x / 1536 * W + dx, y / 1024 * H, ww, ww * c.height / c.width);
      });
      cx.filter = "none"; cx.globalAlpha = 1;
      if (e.nuvem[1] !== "#ffffff") {
        cx.globalCompositeOperation = "soft-light";
        cx.fillStyle = rgba(e.nuvem[1], .5); cx.fillRect(0, 0, W, H * .7);
        cx.globalCompositeOperation = "source-over";
      }
    }

    // só anima com a superfície na tela e a aba aberta; parado (reduzir movimento): repinta a cada 30 s
    let visivel = true, rodando = false;
    function quadroNovo(t) {
      if (!visivel || document.hidden) { rodando = false; return; }
      const h = hora(), e = estadoEm(h);
      pintarCeu(e, h, t);
      if (Math.abs(ultima - h) > .004) { pintarChao(e, h); ultima = h; }   // ~15 s
      if (parado) { rodando = false; setTimeout(liga, 30000); return; }
      requestAnimationFrame(quadroNovo);
    }
    function liga() { if (terra && visivel && !document.hidden && !rodando) { rodando = true; requestAnimationFrame(quadroNovo); } }
    new IntersectionObserver(e => { visivel = e[0].isIntersecting; liga(); }).observe(quadro);
    document.addEventListener("visibilitychange", liga);
    new ResizeObserver(() => { medir(); if (terra && !rodando) { const h = hora(); pintarCeu(estadoEm(h), h, 0); pintarChao(estadoEm(h), h); } }).observe(quadro);

    Promise.all([carregar("img/fundo/terra.webp"), ...[1, 2, 3, 4, 5, 6].map(n => carregar(`img/fundo/nuvens/nuvem${n}.webp`))]).then(([t, ...n]) => {
      if (!t) { ceu.remove(); chao.remove(); return; }   // sem a imagem: fica a pintura de antes
      terra = t;
      // apaga 6% de cada borda das nuvens: restos do céu do recorte viravam retângulo com o céu novo
      nuvens = n.map(img => {
        if (!img) return null;
        const c = document.createElement("canvas"), g = c.getContext("2d");
        c.width = img.width; c.height = img.height;
        g.drawImage(img, 0, 0);
        g.globalCompositeOperation = "destination-in";
        const lg = g.createLinearGradient(0, 0, c.width, 0);
        lg.addColorStop(0, "#0000"); lg.addColorStop(.06, "#000"); lg.addColorStop(.94, "#000"); lg.addColorStop(1, "#0000");
        g.fillStyle = lg; g.fillRect(0, 0, c.width, c.height);
        return c;
      });
      medir();
      const h = hora(), e = estadoEm(h);
      pintarCeu(e, h, performance.now()); pintarChao(e, h); ultima = h;
      quadro.classList.add("com-ceu");   // só agora some a pintura antiga (CSS)
      liga();
    });
  }

  return { montar, estado, hora };
})();
