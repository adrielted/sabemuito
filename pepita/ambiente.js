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
    // ----- vaga-lumes (08/12, dia e noite): espalhados pela tela toda, vagando e piscando (o Adriel pediu longe da fogueira) -----
    const luzVaga = (() => {
      const S = 64, c = document.createElement("canvas"); c.width = c.height = S;
      const g = c.getContext("2d"), rg = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
      rg.addColorStop(0, "rgba(235,255,170,1)"); rg.addColorStop(.18, "rgba(215,255,120,.75)"); rg.addColorStop(1, "rgba(190,255,90,0)");
      g.fillStyle = rg; g.fillRect(0, 0, S, S); return c;
    })();
    const vagas = Array.from({ length: 26 }, () => ({ x: Math.random(), y: aleat(0.3, 0.92), ang: aleat(0, 6.28),
      v: aleat(0.012, 0.03), pisca: aleat(0.5, 1.1), fase: aleat(0, 6.28), s: aleat(0.7, 1.3) }));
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
      const ceu = typeof Ceu !== "undefined" ? Ceu.estado() : null;   // dia e noite (ceu.js)
      const dia = ceu ? ceu.dia : 1, fogo = ceu ? ceu.fogo : 0;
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
        cx.fillStyle = `rgba(${g.cor},${g.a * (0.3 + 0.7 * dia)})`;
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
        const a = Math.sin(Math.PI * f.vida / f.dura) * 0.25 * (0.3 + 0.7 * dia);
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
      if (!aves.length && (proxBando -= dt) <= 0) { if (dia > 0.6) novoBando(); proxBando = aleat(12, 25); }   // à noite, sem aves
      for (const a of aves) {
        a.x += a.v * dt;
        const c = (t * 0.5 + a.fase) % 3;   // bate asa ~2 s, plana ~1 s
        const k = c < 2 ? a.s * 0.55 * Math.sin(t * a.ritmo + a.fase) : a.s * 0.15;
        ave(a.x * W, (a.y + Math.sin(t * 0.7 + a.fase) * 0.004) * H, a.s, k);
      }
      aves = aves.filter(a => a.x < 1.06);

      if (dia < 0.98) cx.filter = `brightness(${0.4 + 0.6 * dia})`;   // a planta escurece com a cena
      desenharPlanta_(dt, rajada);
      cx.filter = "none";
      cx.restore();

      // fogueira: brilho que tremula + faíscas subindo
      const fx = FOGO[0] * W, fy = FOGO[1] * H;
      const brilho = (0.18 + 0.08 * Math.sin(t * 9) * Math.sin(t * 5.3 + 2)) * (1 + 1.3 * fogo);   // à noite a fogueira brilha mais
      const raio = W * (0.03 + 0.025 * fogo);
      const luz = cx.createRadialGradient(fx, fy, 0, fx, fy, raio);
      luz.addColorStop(0, `rgba(255,170,70,${brilho})`);
      luz.addColorStop(1, "rgba(255,170,70,0)");
      cx.fillStyle = luz;
      cx.fillRect(fx - raio, fy - raio, raio * 2, raio * 2);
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

      // vaga-lumes: vagam pela tela toda, mudando de rumo devagar, e piscam
      const vaga = ceu ? ceu.vaga : 0;
      if (vaga > 0.01) {
        cx.globalCompositeOperation = "lighter";
        const tam = W * 0.014;
        for (const v of vagas) {
          v.ang += (Math.random() - 0.5) * dt * 3;
          v.x += Math.cos(v.ang) * v.v * dt;
          v.y += Math.sin(v.ang) * v.v * dt * 0.7;
          if (v.y < 0.3 || v.y > 0.93) v.ang = -v.ang;   // fica entre o céu visível e o chão
          if (v.x < -0.02) v.x = 1.02; else if (v.x > 1.02) v.x = -0.02;
          const a = vaga * Math.max(0, Math.sin(t * v.pisca + v.fase)) ** 3;
          if (a < 0.02) continue;
          cx.globalAlpha = a;
          const d = tam * v.s;
          cx.drawImage(luzVaga, v.x * W - d / 2, v.y * H - d / 2, d, d);
        }
        cx.globalAlpha = 1;
        cx.globalCompositeOperation = "source-over";
      }

      requestAnimationFrame(quadroNovo);
    }

    soltarDepois(3500);   // se a janela de "como jogar" abrir, o jogo pausa isto e solta depois que ela fecha
    return { pausarPlanta, soltarDepois };
  }

  // ----- subsolo (08/12): partículas por camada, uma sumindo enquanto a outra aparece -----
  // areia caindo → gotas do lençol freático → poeira → brilhos no escuro → brasas subindo.
  // Cada partícula mora no mundo (px abaixo do chão), então sobe junto com a terra quando a broca desce.
  // Densidade "bem presente" (pedido do Adriel); para deixar leve, baixar DENSIDADE.
  const DENSIDADE = 190 / (1920 * 1080);   // partículas por px² de tela
  // [tipo, começa a entrar, totalmente dentro, começa a sair, saiu] em px abaixo do chão; peso relativo de quantidade
  const ZONAS = [
    ["areia", -1, 0, 850, 1300, 1],
    ["gota", 850, 1300, 2150, 2700, 0.45],
    ["poeira", 2150, 2700, 4800, 5500, 1],
    ["brilho", 4800, 5500, 9800, 10600, 0.7],
    ["brasa", 9800, 10600, 1e9, 1e9, 0.9],
  ];
  const suave = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
  const peso = (z, d) => d < z[1] || d > z[4] ? 0 : Math.min(suave((d - z[1]) / (z[2] - z[1] || 1)), 1 - suave((d - z[3]) / (z[4] - z[3] || 1)));

  // halo pré-desenhado (gradiente por partícula a cada quadro sairia caro)
  function halo(rgb) {
    const S = 64, c = document.createElement("canvas");
    c.width = c.height = S;
    const g = c.getContext("2d"), r = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    r.addColorStop(0, `rgba(${rgb},1)`); r.addColorStop(0.25, `rgba(${rgb},.45)`); r.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = r; g.fillRect(0, 0, S, S);
    return c;
  }

  function subsolo({ cena, mundo, maquina, ceu, escuroEm }) {
    if (!cena || !mundo || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const cv = document.createElement("canvas");
    cv.className = "vento particulas";
    cena.insertBefore(cv, maquina);   // por cima da terra e do escuro, por baixo da máquina
    const cx = cv.getContext("2d");
    let W = 1, H = 1;
    new ResizeObserver(() => {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      W = cv.clientWidth || 1; H = cv.clientHeight || 1;
      cv.width = W * dpr; cv.height = H * dpr;
      cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }).observe(cv);

    const HALOS = { brilho: [halo("120,255,210"), halo("150,190,255"), halo("200,255,140")], brasa: halo("255,130,40") };
    let ps = [], t = 0, antes = 0, rodando = false;

    function nova(tipo, x, d) {
      const p = { tipo, x, d, idade: 0, fase: aleat(0, 6.28) };
      if (tipo === "areia") Object.assign(p, { vida: aleat(3, 6), vx: aleat(-4, 4), vy: aleat(25, 60), r: aleat(0.8, 1.9),
        cor: Math.random() < 0.7 ? "196,140,80" : "240,210,160" });
      else if (tipo === "gota") Object.assign(p, { vida: aleat(2.5, 4.5), vx: 0, vy: 0, espera: aleat(0.2, 1.4), r: aleat(1.4, 2.4) });
      else if (tipo === "poeira") Object.assign(p, { vida: aleat(5, 10), vx: aleat(-6, 6), vy: aleat(-4, 6), r: aleat(1, 2.6) });
      else if (tipo === "brilho") Object.assign(p, { vida: aleat(5, 11), vx: aleat(-12, 12), vy: aleat(-10, 10), r: aleat(6, 13),
        img: HALOS.brilho[Math.floor(Math.random() * 3)], pisca: aleat(1.2, 3) });
      else Object.assign(p, { vida: aleat(2.5, 5), vx: aleat(-8, 8), vy: -aleat(25, 70), r: aleat(5, 10) });
      return p;
    }

    function quadro(agora) {
      if (document.hidden) { rodando = false; return; }
      const dt = Math.min((agora - antes) / 1000, 0.05);
      antes = agora; t += dt;
      // onde o mundo está agora (no meio da transição também): desloc = y na tela do topo do mundo
      const desloc = new DOMMatrix(getComputedStyle(mundo).transform).m42;
      const prof = y => y - desloc - ceu;   // y da tela → px abaixo do chão
      const topo = prof(0), base = prof(H);
      // luz do farol: centro da máquina em coordenadas do canvas (a câmera escala os dois juntos)
      const rc = cv.getBoundingClientRect(), rm = maquina.getBoundingClientRect(), esc = rc.height / H || 1;
      const lx = (rm.left + rm.width / 2 - rc.left) / esc, ly = (rm.top + rm.height / 2 - rc.top) / esc;

      // repõe partículas até a densidade da parte visível do subsolo
      if (base > 0) {
        const meio = (Math.max(topo, 0) + base) / 2, visivel = (base - Math.max(topo, 0)) / H;
        const alvo = DENSIDADE * W * H * visivel * ZONAS.reduce((s, z) => s + peso(z, meio) * z[5], 0);
        for (let k = 0; k < 14 && ps.length < alvo; k++) {
          const d = aleat(Math.max(topo, 0), base), pesos = ZONAS.map(z => peso(z, d) * z[5]);
          let r = Math.random() * pesos.reduce((a, b) => a + b, 0), i = 0;
          while (i < pesos.length - 1 && (r -= pesos[i]) > 0) i++;
          if (pesos[i] > 0) ps.push(nova(ZONAS[i][0], aleat(0, W), d));
        }
      }

      cx.clearRect(0, 0, W, H);
      ps = ps.filter(p => {
        p.idade += dt;
        if (p.tipo === "gota") {   // fica parada um instante, depois cai acelerando
          if (p.idade > p.espera) p.vy += 420 * dt;
        } else if (p.tipo === "poeira" || p.tipo === "brilho") {
          p.vx += Math.sin(t * 0.8 + p.fase) * 6 * dt; p.vy += Math.cos(t * 0.6 + p.fase) * 6 * dt;
        }
        p.x += (p.vx + (p.tipo === "areia" ? Math.sin(t * 2 + p.fase) * 6 : 0) + (p.tipo === "brasa" ? Math.sin(t * 3 + p.fase) * 14 : 0)) * dt;
        p.d += p.vy * dt;
        const y = p.d + ceu + desloc;
        if (p.idade > p.vida || y < -60 || y > H + 60) return false;
        const z = ZONAS.find(z => z[0] === p.tipo);
        let a = Math.min(1, p.idade / 0.7) * Math.min(1, (p.vida - p.idade) / 1) * peso(z, p.d);
        if (a <= 0.01) return true;
        const luz = Math.max(0, 1 - Math.hypot(p.x - lx, y - ly) / 380);   // perto do farol fica mais claro
        const sombra = 1 - escuroEm(p.d) * 0.9;                            // o que não brilha some no escuro

        if (p.tipo === "areia") {
          cx.fillStyle = `rgba(${p.cor},${a * 0.75 * Math.max(sombra, luz)})`;
          cx.beginPath(); cx.arc(p.x, y, p.r, 0, 6.28); cx.fill();
        } else if (p.tipo === "gota") {
          a *= Math.max(sombra, 0.35 + luz);
          const l = Math.min(14, 2 + p.vy * 0.04);
          cx.fillStyle = `rgba(175,220,255,${a * 0.8})`;
          cx.beginPath();
          cx.moveTo(p.x, y - l - p.r);
          cx.quadraticCurveTo(p.x + p.r, y - p.r * 0.3, p.x, y + p.r);
          cx.quadraticCurveTo(p.x - p.r, y - p.r * 0.3, p.x, y - l - p.r);
          cx.fill();
          cx.fillStyle = `rgba(255,255,255,${a * 0.7})`;
          cx.beginPath(); cx.arc(p.x - p.r * 0.3, y - p.r * 0.2, p.r * 0.35, 0, 6.28); cx.fill();
        } else if (p.tipo === "poeira") {
          cx.fillStyle = `rgba(235,215,185,${a * Math.min(1, 0.55 + 0.6 * luz) * Math.max(sombra, luz, 0.5)})`;
          cx.beginPath(); cx.arc(p.x, y, p.r, 0, 6.28); cx.fill();
        } else if (p.tipo === "brilho") {
          const pis = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * p.pisca + p.fase));
          cx.globalAlpha = a * pis;
          cx.drawImage(p.img, p.x - p.r, y - p.r, p.r * 2, p.r * 2);
          cx.globalAlpha = 1;
        } else {
          const tr = 0.6 + 0.4 * Math.sin(t * 11 + p.fase) * Math.sin(t * 7 + p.fase * 2);
          cx.globalAlpha = a * tr * 0.8;
          cx.drawImage(HALOS.brasa, p.x - p.r, y - p.r, p.r * 2, p.r * 2);
          cx.globalAlpha = 1;
          cx.fillStyle = `rgba(255,230,150,${a * tr})`;
          cx.beginPath(); cx.arc(p.x, y, 1.1, 0, 6.28); cx.fill();
        }
        return true;
      });
      requestAnimationFrame(quadro);
    }
    function liga() { if (!document.hidden && !rodando) { rodando = true; antes = performance.now(); requestAnimationFrame(quadro); } }
    document.addEventListener("visibilitychange", liga);
    liga();
  }

  return { superficie, subsolo };
})();
