// Ambiente da superfície (08/12): areia voando o tempo todo, planta rolando de vez em quando, faíscas da fogueira.
// Tudo num canvas por cima da imagem da superfície; posições em fração da imagem (superficie.webp).
// Só anima quando a superfície está na tela e a aba está aberta.
const Ambiente = (() => {
  const FOGO = [0.869, 0.818];      // fogueira da barraca
  const CHAO = [0.805, 0.915];      // faixa de areia: do horizonte até a borda de terra
  const PLANTA = [15000, 30000];    // intervalo entre plantas (ms)
  const aleat = (a, b) => a + Math.random() * (b - a);

  // planta rolando (capim seco embolado), desenhada uma vez num canvas fora da tela
  function desenharPlanta() {
    const S = 160, c = document.createElement("canvas");
    c.width = c.height = S;
    const g = c.getContext("2d");
    g.translate(S / 2, S / 2);
    g.lineCap = "round";
    const cores = ["#7a4c22", "#9c6a35", "#b88a50", "#5e3a1a", "#c9a062"];
    const miolo = g.createRadialGradient(-8, -10, 4, 0, 0, 56);   // volume: miolo escuro, luz de cima à esquerda
    miolo.addColorStop(0, "rgba(150,105,55,.55)");
    miolo.addColorStop(0.7, "rgba(95,60,28,.45)");
    miolo.addColorStop(1, "rgba(95,60,28,0)");
    g.fillStyle = miolo;
    g.beginPath(); g.arc(0, 0, 56, 0, 6.28); g.fill();
    for (let i = 0; i < 150; i++) {
      const r = aleat(18, 66), a0 = aleat(0, 6.28);
      g.strokeStyle = cores[i % cores.length];
      g.lineWidth = aleat(2.2, 4.2);
      g.beginPath();
      g.arc(aleat(-14, 14), aleat(-14, 14), r * 0.7, a0, a0 + aleat(0.6, 2.2));
      g.stroke();
    }
    for (let i = 0; i < 26; i++) {   // gravetos soltos para a borda não ficar redonda demais
      const a = aleat(0, 6.28), r1 = aleat(30, 50), r2 = r1 + aleat(10, 22);
      g.strokeStyle = cores[i % 3];
      g.lineWidth = aleat(1.2, 2.2);
      g.beginPath();
      g.moveTo(Math.cos(a) * r1, Math.sin(a) * r1);
      g.lineTo(Math.cos(a + 0.15) * r2, Math.sin(a + 0.15) * r2);
      g.stroke();
    }
    return c;
  }

  function superficie(quadro) {
    const nada = { pausarPlanta() {}, soltarDepois() {} };
    if (!quadro || matchMedia("(prefers-reduced-motion: reduce)").matches) return nada;

    const cv = document.createElement("canvas");
    cv.className = "vento";
    quadro.appendChild(cv);
    const cx = cv.getContext("2d");
    let W = 1, H = 1;
    new ResizeObserver(() => {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      W = cv.clientWidth || 1; H = cv.clientHeight || 1;
      cv.width = W * dpr; cv.height = H * dpr;
      cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }).observe(cv);

    // ----- areia (v3, 08/12): grãos ocre rente ao chão, o tempo todo (a v2, na tela inteira com risquinhos, ficou artificial) -----
    function grao(qualquerX) {
      const p = Math.random() ** 1.6;   // mais grãos lá no fundo, poucos na frente
      return { x: qualquerX ? Math.random() : aleat(-0.05, 0), p, y: CHAO[0] + p * (CHAO[1] - CHAO[0]) - aleat(0, 0.015),
        v: 0.05 + p * 0.11, r: 0.9 + p * 1.6, a: aleat(0.45, 0.85), fase: aleat(0, 6.28),
        cor: Math.random() < 0.75 ? "168,104,52" : "255,236,200" };   // 3 ocre para 1 claro
    }
    const graos = Array.from({ length: 150 }, () => grao(true));
    let fiapos = [], proxFiapo = 1;
    // ----- aves no fundo do céu (08/12; a areia no alto não ficou boa) -----
    // bandinho de 3 a 5 passando de vez em quando (o Adriel escolheu este em vez de urubus planando em círculo)
    let aves = [], proxBando = 5;
    function novoBando() {
      const y = aleat(0.32, 0.44), n = 3 + Math.floor(Math.random() * 3), v = aleat(0.045, 0.06);
      for (let k = 0; k < n; k++)
        aves.push({ x: -0.04 - k * aleat(0.015, 0.03), y: y + (k % 2 ? 1 : -1) * k * aleat(0.006, 0.012), v: v * aleat(0.95, 1.05),
          s: aleat(4.5, 7), fase: aleat(0, 6.28), ritmo: aleat(6, 8) });
    }
    // asa em "v" arredondado; k = quanto as pontas estão acima do corpo (batida de asa)
    function ave(x, y, s, k) {
      cx.beginPath();
      cx.moveTo(x - s, y - k);
      cx.quadraticCurveTo(x - s * 0.45, y - k * 0.2 - s * 0.25, x, y);
      cx.quadraticCurveTo(x + s * 0.45, y - k * 0.2 - s * 0.25, x + s, y - k);
      cx.stroke();
    }
    // ----- fogueira -----
    let faiscas = [], proxFaisca = 0;
    // ----- planta -----
    const sprite = desenharPlanta();
    let planta = null, timer = null;
    function soltar() {
      const p = aleat(0.45, 1);   // profundidade: mais perto = maior e mais embaixo
      planta = { x: -0.06, p, y: CHAO[0] + 0.02 + p * 0.07, d: 0.034 + p * 0.026, v: aleat(0.085, 0.12), giro: 0, pulo: 0, alt: aleat(0.5, 1) };
    }
    function soltarDepois(ms) {
      clearTimeout(timer);
      timer = setTimeout(() => { if (!planta) soltar(); soltarDepois(aleat(...PLANTA)); }, ms);
    }
    function pausarPlanta() { clearTimeout(timer); }

    let t = 0, antes = 0, visivel = true, rodando = false;
    new IntersectionObserver(e => { visivel = e[0].isIntersecting; liga(); }).observe(cv);
    document.addEventListener("visibilitychange", liga);
    function liga() {
      if (visivel && !document.hidden && !rodando) { rodando = true; antes = performance.now(); requestAnimationFrame(quadroNovo); }
    }

    function desenharPlanta_(dt, rajada) {
      // planta rolando: pulinhos, gira conforme anda, sombra no chão
      if (planta) {
        const pl = planta, d = pl.d * W;
        pl.x += pl.v * (0.7 + rajada * 0.3) * dt;
        pl.giro += (pl.v * W * dt) / (d / 2);
        pl.pulo += dt * 3.6;
        const alt = Math.abs(Math.sin(pl.pulo)) * d * 0.55 * pl.alt * (0.6 + 0.4 * Math.sin(pl.pulo * 0.31));
        const x = pl.x * W, chao = pl.y * H;
        cx.fillStyle = `rgba(90,50,20,${0.22 * (1 - alt / d)})`;
        cx.beginPath(); cx.ellipse(x, chao, d * 0.42 * (1 - alt / (d * 2)), d * 0.09, 0, 0, 6.28); cx.fill();
        cx.save();
        cx.translate(x, chao - d / 2 - alt);
        cx.rotate(pl.giro);
        cx.drawImage(sprite, -d / 2, -d / 2, d, d);
        cx.restore();
        if (pl.x > 1.08) planta = null;
    }
    }

    function quadroNovo(agora) {
      if (!visivel || document.hidden) { rodando = false; return; }
      const dt = Math.min((agora - antes) / 1000, 0.05);
      antes = agora; t += dt;
      // vento: calmo com rajadas lentas de vez em quando
      const rajada = 1 + 1.4 * Math.max(0, Math.sin(t * 0.37) * Math.sin(t * 0.11 + 1));
      cx.clearRect(0, 0, W, H);
      cx.save();   // vento da direita para a esquerda (pedido do Adriel): areia, fiapos e planta desenhados espelhados
      cx.translate(W, 0); cx.scale(-1, 1);

      // grãos do chão
      for (const g of graos) {
        g.x += g.v * rajada * dt;
        if (g.x > 1.03) Object.assign(g, grao(false));
        const y = (g.y + Math.sin(t * 3 + g.fase) * 0.003 * rajada) * H;
        cx.fillStyle = `rgba(${g.cor},${g.a})`;
        cx.beginPath(); cx.arc(g.x * W, y, g.r, 0, 6.28); cx.fill();
      }

      // fiapos rente ao chão (mais e mais fortes na rajada)
      proxFiapo -= dt * rajada;
      if (proxFiapo <= 0) {
        proxFiapo = aleat(0.6, 1.6);
        const p = Math.random();
        fiapos.push({ x: aleat(-0.15, 0.8), y: CHAO[0] + p * (CHAO[1] - CHAO[0] - 0.01) - aleat(0, 0.02), l: aleat(0.08, 0.2),
          v: 0.12 + p * 0.1, vida: 0, dura: aleat(1.6, 2.8), onda: aleat(0, 6.28), w: 1.5 + p * 3 });
      }
      fiapos = fiapos.filter(f => (f.vida += dt) < f.dura);
      cx.lineCap = "round";
      for (const f of fiapos) {
        f.x += f.v * rajada * dt;
        const a = Math.sin(Math.PI * f.vida / f.dura) * 0.25;
        const x0 = f.x * W, y0 = f.y * H, x1 = (f.x + f.l) * W;
        const grad = cx.createLinearGradient(x0, 0, x1, 0);
        grad.addColorStop(0, "rgba(196,132,72,0)");
        grad.addColorStop(0.6, `rgba(196,132,72,${a})`);
        grad.addColorStop(1, "rgba(196,132,72,0)");
        cx.strokeStyle = grad;
        cx.lineWidth = f.w;
        cx.beginPath();
        cx.moveTo(x0, y0);
        cx.quadraticCurveTo((x0 + x1) / 2, y0 + Math.sin(t * 2 + f.onda) * H * 0.008, x1, y0 - H * 0.004);
        cx.stroke();
      }

      // aves: silhueta roxa-escura de longe (cor das montanhas), batendo asa e planando
      cx.strokeStyle = "rgba(78,52,82,.6)";
      cx.lineWidth = 1.6;
      if (!aves.length && (proxBando -= dt) <= 0) { novoBando(); proxBando = aleat(12, 25); }
      for (const a of aves) {
        a.x += a.v * dt;
        const c = (t * 0.5 + a.fase) % 3;   // bate asa ~2 s, plana ~1 s
        const k = c < 2 ? a.s * 0.55 * Math.sin(t * a.ritmo + a.fase) : a.s * 0.15;
        ave(a.x * W, (a.y + Math.sin(t * 0.7 + a.fase) * 0.004) * H, a.s, k);
      }
      aves = aves.filter(a => a.x < 1.06);

      desenharPlanta_(dt, rajada);
      cx.restore();

      // fogueira: brilho que tremula + faíscas subindo
      const fx = FOGO[0] * W, fy = FOGO[1] * H;
      const brilho = 0.18 + 0.08 * Math.sin(t * 9) * Math.sin(t * 5.3 + 2);
      const luz = cx.createRadialGradient(fx, fy, 0, fx, fy, W * 0.03);
      luz.addColorStop(0, `rgba(255,170,70,${brilho})`);
      luz.addColorStop(1, "rgba(255,170,70,0)");
      cx.fillStyle = luz;
      cx.fillRect(fx - W * 0.03, fy - W * 0.03, W * 0.06, W * 0.06);
      proxFaisca -= dt;
      if (proxFaisca <= 0) {
        proxFaisca = aleat(0.08, 0.35);
        faiscas.push({ x: FOGO[0] + aleat(-0.004, 0.004), y: FOGO[1], vy: aleat(0.035, 0.07), vida: 0, dura: aleat(0.8, 1.8), osc: aleat(0, 6.28) });
      }
      faiscas = faiscas.filter(f => (f.vida += dt) < f.dura);
      for (const f of faiscas) {
        f.y -= f.vy * dt;
        f.x += (-0.006 * rajada + Math.sin(t * 6 + f.osc) * 0.004) * dt;
        const a = 1 - f.vida / f.dura;
        cx.fillStyle = `rgba(255,140,40,${a * 0.35})`;
        cx.beginPath(); cx.arc(f.x * W, f.y * H, 2.6, 0, 6.28); cx.fill();
        cx.fillStyle = `rgba(255,225,140,${a})`;
        cx.beginPath(); cx.arc(f.x * W, f.y * H, 1.1, 0, 6.28); cx.fill();
      }

      requestAnimationFrame(quadroNovo);
    }

    soltarDepois(3500);   // se a janela de "como jogar" abrir, o jogo pausa isto e solta depois que ela fecha
    return { pausarPlanta, soltarDepois };
  }

  return { superficie };
})();
