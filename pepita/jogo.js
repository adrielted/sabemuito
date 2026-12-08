// Pepita: protótipo jogável. Bloco 2 (jogabilidade) + bloco 3 (visual estilo C), 02/12/2026. Sem backend.
(() => {
  const TEMPO = 25;
  const K = 1;            // pixels por metro (03/12, noite: 1 m = 1 px; os metros deixaram de ser pontos × 10 para a máquina cavar mais)
  const CEU = 900;        // altura do céu no mundo, em px
  const FUNDO = 26000;    // profundidade desenhada, em metros (cabe 7 pepitas: 7 × 3.500 + ENTRADA)
  const ENTRADA = 40;     // o quanto a máquina entra na terra antes da 1ª categoria (não conta na profundidade mostrada)

  // nível 1..5 do !N; a Pepita é um nível à parte (6). Pontos e metros são provisórios.
  // Metros (03/12, noite): a maioria acerta de cascalho a cobre, então esses cavam mais; o cascalho enterra a máquina inteira.
  const NIVEIS = [
    { nome: "Tempo esgotado", pts: 0, m: 0, emoji: "❌",
      frases: ["O relógio ganhou essa.", "Ficou na superfície.", "A broca nem girou."] },
    { nome: "Cascalho", pts: 10, m: 250, emoji: "🪨",
      frases: ["Todo mundo pensou nessa.", "Muito básico.", "Pegou da superfície."] },
    { nome: "Carvão", pts: 25, m: 400, emoji: "⚫",
      frases: ["Já tá sujando a mão.", "Cavou um pouquinho.", "Dá pra melhorar."] },
    { nome: "Cobre", pts: 50, m: 800, emoji: "🟠",
      frases: ["Opa, brilhou!", "Mandou bem.", "Aí sim, garimpeiro."] },
    { nome: "Prata", pts: 100, m: 1400, emoji: "⚪",
      frases: ["Tu é inteligente, hein?", "Isso é que é garimpo.", "Que resposta fina."] },
    { nome: "Ouro", pts: 200, m: 2400, emoji: "🟡",
      frases: ["Achou ouro!", "Quase ninguém chega aqui.", "Você é genial."] },
    { nome: "Pepita", pts: 300, m: 3500, emoji: "✨",
      frases: ["A resposta mais rara da categoria!"] },
  ];

  // subsolo (03/12): peças do ChatGPT preparadas por 04 - Sistema/imagens/subsolo.py (img/fundo/subsolo).
  // [arquivo, de, até] em px abaixo do chão; "r" no nome = peça que repete. Cada peça (menos a 1ª) começa
  // FUNDE px antes e aparece aos poucos por cima da anterior. 1.024 px ≈ 1.140 m.
  const FUNDE = 140;
  const SUBSOLO = [["1", 0, 1024], ["2", 1024, 2048], ["3", 2048, 3072], ["3r", 3072, 5120], ["4", 5120, 6144],
    ["5r", 6144, 10240], ["6", 10240, 11264], ["7r", 11264, FUNDO * K]];
  const FRASES = [[860, "— aqui acaba a areia"], [1710, "— lençol freático"], [3330, "— nem minhoca chega aqui"],
    [5670, "— brilho no escuro"], [10710, "— tá esquentando…"]];
  // detalhes escondidos na terra (03/12): folhas do ChatGPT recortadas por 04 - Sistema/imagens/grade.swift (img/fundo/detalhes).
  // [arquivo, px abaixo do chão, x em % da largura, largura em px, giro em graus, -1 = virado para a esquerda]
  // Poucos e longe do túnel (x ≈ 30% no PC). Cada um na camada que faz sentido: bichos e lixo na terra, fósseis na rocha.
  const DETALHES = [
    ["escorpiao", 300, 64, 92, 0, 1], ["chinelo", 930, 80, 78, -14, 1],
    ["celular", 1260, 88, 36, 22, 1], ["lacraia", 1330, 50, 96, -4, -1], ["minhoca", 1520, 7, 70, 6, 1],
    ["amonite", 2560, 72, 66, 18, 1], ["osso", 2980, 11, 100, -16, 1], ["minhoca-capacete", 3345, 17, 74, 0, 1],
    ["peixe", 4120, 80, 100, -8, 1], ["trilobita", 4720, 14, 64, 12, 1],
    ["cranio", 6050, 66, 130, -6, 1], ["amonite", 7250, 9, 56, -30, 1], ["osso", 9650, 47, 90, 24, -1],
    ["cranio", 13400, 12, 110, 8, -1],
  ];
  // escuro que vai fechando com a profundidade (metros, opacidade); na lava ele recua um pouco.
  // A máquina tem um farol: um buraco no escuro que acompanha a descida (ver .escuro no CSS).
  const ESCURO = [[0, 0], [1000, 0], [2070, .12], [3150, .32], [5130, .48], [6300, .62], [9450, .7], [10350, .5], [11520, .36], [FUNDO, .4]];

  // ---------- desenhos ----------
  // gemas: imagens do ChatGPT (02/12) recortadas por 04 - Sistema/imagens/grade.swift; 0 = tempo esgotado
  const FAISCAS = `<span class="faisca" style="left:-14%;top:4%">✦</span><span class="faisca" style="right:-16%;top:30%;animation-delay:.5s">✦</span><span class="faisca" style="left:8%;bottom:-6%;animation-delay:.9s">✦</span>`;
  const gema = (n, faiscas) => !n
    ? `<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="13" fill="none" stroke="#8a7f72" stroke-width="2.5" stroke-dasharray="4 4"/></svg>`
    : `<span class="gm"><img src="img/gemas/${n}.webp" alt="">${n === 6 && faiscas ? FAISCAS : ""}</span>`;
  for (let n = 1; n <= 6; n++) new Image().src = `img/gemas/${n}.webp`;   // carrega antes da 1ª revelação
  // plaquinha (07/12): carimbo da raridade em palavra (ideia do Adriel), tinta legível no metal; cor do rastro da gema
  const RARO = [null, "COMUM", "INCOMUM", "RARO", "ÉPICO", "LENDÁRIO", "MÍTICO"];
  const TINTA = [null, "#6f665c", "#46546c", "#c0592a", "#7a4fb0", "#b8860b", "#e8590c"];
  [null, "#a39a8e", "#7f8ea6", "#e07a3f", "#d6e6f2", "#f5c542", "#ffb627"].forEach((c, k) => { if (k) NIVEIS[k].cor = c; });

  // mascote: cabine e rosto em imagem (ChatGPT, recortados por 04 - Sistema/imagens); broca em código (maquina.js, 03/12)
  const M = "img/mascote/";
  const MAQUINA = `<div class="maq-s"><div class="maq-g">
    ${Maquina.broca()}
    <img class="cabine" src="${M}cabine.webp" alt="">
    <div class="janela"><img class="piloto" id="rosto" src="${M}rosto-sorri.webp" alt=""></div>
    <span class="lanterna"></span>
  </div></div>`;   // lanterna (08/12): entre o vidro e a broca; acende à noite na superfície
  const TATU = `<img class="bob" src="${M}tatu-acena.webp" alt="">`;
  // rosto na janela conforme o nível (0 = tempo esgotado)
  const ROSTO = ["triste", "hum", "sem-graca", "sorri", "satisfeito", "estrelas", "uau"];
  const calmo = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

  // tatu animado (respira, pisca, acena) pelo desenhador próprio (rig.js), com os dados
  // exportados do projeto Rive (tatu-rig.js). Sem WebGL2, ou com "reduzir movimento", fica o PNG.
  // O canvas é maior que a caixa do tatu (folga em cima e dos lados, ver .tatu-anim no CSS) para ele esticar no pulo.
  let rig = null;                                   // só fica pronto depois de carregar a imagem
  function ligarRig() {
    if (calmo() || !window.Rig || !window.RIGS || !RIGS.tatu) return;
    const img = tatuFora.querySelector("img"), cv = document.createElement("canvas");
    cv.className = "tatu-anim";
    tatuFora.appendChild(cv);
    const r = Rig.criar(cv, RIGS.tatu, {
      visivel: () => getComputedStyle(tatuFora).opacity !== "0",
      aoPronto: () => { img.style.visibility = "hidden"; rig = r; },
      folga: { cima: .3, lados: .3 },
    });
    if (!r) cv.remove();
  }
  // troca o rosto com um pulinho (só anima se mudou)
  function poeRosto(nome) {
    const r = $("rosto"), src = M + "rosto-" + nome + ".webp";
    if (!r || r.getAttribute("src") === src) return;
    r.src = src;
    if (!calmo()) r.animate([{ transform: "translateY(8%) scale(.9)" }, { transform: "translateY(-4%) scale(1.06)", offset: .55 }, { transform: "none" }],
      { duration: 320, easing: "cubic-bezier(.3,0,.3,1)" });
  }
  // a máquina amassa e volta como mola (pousar, parar a descida)
  function quica(forca = 1) {
    if (calmo()) return;
    const f = v => 1 + (v - 1) * forca;
    maquina.querySelector(".maq-s").animate([
      { transform: "none" },
      { transform: `scale(${f(1.07)}, ${f(.9)})`, offset: .25 },
      { transform: `scale(${f(.97)}, ${f(1.04)})`, offset: .55 },
      { transform: `scale(${f(1.01)}, ${f(.99)})`, offset: .8 },
      { transform: "none" }], { duration: 420, easing: "ease-out" });
  }
  // o tatu agacha, pula em arco até a janela e entra; chama "depois" quando some.
  // Com o rig, o corpo (agachar, esticar, orelhas, cauda, braço) é a animação "Pular" do projeto Rive
  // e aqui fica só o voo, que começa no quadro 19 dela (o impulso). Sem o rig (PNG), o CSS também espreme e estica.
  function pulaNaMaquina(depois) {
    if (calmo()) { tatuFora.style.opacity = 0; return depois(); }
    const a = tatuFora.getBoundingClientRect(), j = maquina.querySelector(".janela").getBoundingClientRect();
    const dx = j.left + j.width / 2 - (a.left + a.width / 2), dy = j.top + j.height / 2 - (a.top + a.height * .45);
    const alto = Math.max(70, -dy + 60), q = [];
    const pulo = rig && rig.tocar ? rig.tocar("Pular") : 0;                                             // ms (0 = sem o rig)
    const dur = pulo || 820, sai = pulo ? (19 / 60) * 1000 / pulo : .2;
    q.push({ transform: "none", offset: 0, easing: "ease-out" });
    q.push({ transform: pulo ? "none" : "translate(0, 4px) scale(1.12, .84)", offset: sai, easing: "ease-in" });   // agacha
    for (let k = 1; k <= 12; k++) {                                                          // voo em parábola
      const t = k / 12, x = dx * t, y = dy * t - alto * 4 * t * (1 - t);
      const estica = !pulo && t < .25, sx = estica ? .9 : 1, sy = estica ? 1.12 : 1, esc = t > .7 ? 1 - (t - .7) * 1.6 : 1;
      q.push({ transform: `translate(${x}px, ${y}px) rotate(${10 * Math.sin(t * Math.PI)}deg) scale(${sx * esc}, ${sy * esc})`,
        opacity: t > .9 ? 0 : 1, offset: sai + t * (1 - sai), easing: "linear" });
    }
    const an = tatuFora.animate(q, { duration: dur, fill: "forwards" });
    an.onfinish = depois;
  }
  ["sorri", ...ROSTO, "festa", "ombros"].forEach(n => new Image().src = M + (n === "festa" || n === "ombros" ? "tatu-" : "rosto-") + n + ".webp");

  // ---------- estado ----------
  const $ = id => document.getElementById(id);
  // Qual dia jogar: quem escolhe é o bloco DIAS no index.html (gerado pelo gerar_dados.py,
  // onde fica o INICIO), que baixa só o arquivo do dia (dias/N.js). Testar outro dia: ?dia=2.
  const DIA = window.PEPITA_HOJE.n - 1;
  const cats = window.PEPITA_HOJE.categorias;
  const mundo = $("mundo"), maquina = $("maquina"), tunel = $("tunel"), tatuFora = $("tatu-fora"), escuro = $("escuro"), farol = $("farol");
  let i = 0, fim = 0, timer = null, aberta = false, jogadas = [], recusadas = [];   // recusadas[k]: o que deu "só terra" na categoria k
  let prof = 0, fase = "inicio", H = 0, yt = 0, motor = null, larguraTunel = 0;
  const ROCHA = 5120;   // a partir daqui (camada 4) a broca está na rocha: mais faíscas, pedrinhas e poeira cinza

  const sorteia = a => a[Math.floor(Math.random() * a.length)];
  const fmt = m => Math.round(m).toLocaleString("pt-BR") + " m";
  const mostrado = m => Math.max(0, m - ENTRADA);   // profundidade mostrada: sem a entrada
  const meiaMaq = () => maquina.offsetHeight / 2;
  const noPC = () => matchMedia("(min-width: 900px)").matches;   // layout em duas colunas
  const total = () => jogadas.reduce((s, j) => s + j.pts, 0);

  function setFase(f) {
    fase = f;
    document.body.className = "fase-" + f;
  }
  function mostra(id) {
    document.querySelectorAll(".tela").forEach(t => t.classList.toggle("ativa", t.id === id));
  }

  // ---------- o mundo ----------
  let ambiente = null;
  function construirMundo() {
    const y = m => CEU + m * K;

    // céu acima da imagem (telas estreitas); embaixo, cor de reserva enquanto as peças carregam
    mundo.style.height = y(FUNDO) + "px";
    mundo.style.background = `linear-gradient(to bottom, var(--ceu-topo, #86c4e6) ${CEU}px, #b8503a ${CEU}px, #4a3a36 ${y(3500)}px, #16222c ${y(7000)}px, #1a1110 ${y(13000)}px)`;

    // superfície: imagem do ChatGPT (03/12); a linha do chão da imagem fica em CEU
    // nuvens: recortadas da imagem por 04 - Sistema/imagens/nuvens.py e reposicionadas onde a tela do PC mostra
    // [arquivo, x, y, largura] em px da imagem (1536×1024); a tela mostra mais ou menos de y=290 para baixo
    const NUVENS = [[1, 20, 320, 434], [5, 600, 330, 322], [3, 1090, 300, 437], [4, 520, 470, 236], [2, 180, 570, 132], [6, 1350, 560, 138]];
    const nuvens = NUVENS.map(([n, x, t, w], i) =>
      `<img class="nuvem" src="img/fundo/nuvens/nuvem${n}.webp" alt="" style="left:${x / 15.36}%;top:${t / 10.24}%;width:${w / 15.36}%;animation-delay:${-i * 13}s">`).join("");
    // subsolo antes da superfície, para a borda de terra da imagem da superfície ficar por cima
    let html = SUBSOLO.map(([n, de, ate], i) => {
      const f = i ? FUNDE : 0;
      return `<div class="peca${n.endsWith("r") ? " repete" : ""}${i ? " funde" : ""}" style="top:${CEU + de - f}px;height:${ate - de + f}px;background-image:url(img/fundo/subsolo/${n}.webp)"></div>`;
    }).join("");
    html += DETALHES.map(([n, py, x, w, giro, lado]) =>
      `<span class="detalhe" style="top:${CEU + py}px;left:${x}%;width:${w}px;transform:translate(-50%,-50%) rotate(${giro}deg) scaleX(${lado})"><img src="img/fundo/detalhes/${n}.webp" alt="" loading="lazy"></span>`).join("");
    html += `<div class="noite-solo" style="top:${CEU}px"></div>`;   // à noite, o começo do subsolo escurece junto com a superfície (ceu.js)
    html += `<div class="superficie" style="top:${CEU}px"><div class="quadro"><img src="img/fundo/superficie.webp" alt="">${nuvens}</div></div>`;
    html += FRASES.map(([m, t]) => `<span class="marca" style="top:${y(m)}px">${t}</span>`).join("");
    $("camadas").innerHTML = html;
    if (typeof Ceu !== "undefined") Ceu.montar(document.querySelector(".superficie .quadro"), mundo);   // dia e noite pelo relógio do jogador (08/12)
    if (typeof Ambiente !== "undefined") ambiente = Ambiente.superficie(document.querySelector(".superficie .quadro"));   // areia, planta rolando, fogueira (08/12)
    if (typeof Ambiente !== "undefined" && Ambiente.subsolo)   // partículas por camada no subsolo (08/12)
      Ambiente.subsolo({ cena: document.querySelector(".cena"), mundo, maquina, ceu: CEU, escuroEm });

    // escuro por profundidade, com o buraco do farol
    Object.assign(escuro.style, { top: CEU + "px", height: FUNDO * K + "px",
      background: `linear-gradient(to bottom, ${ESCURO.map(([m, a]) => `rgba(8,5,10,${a}) ${m * K}px`).join(", ")})` });

    // régua: risco a cada 50 m, número a cada 1.000 m; começa onde a máquina entra (ENTRADA), que é o 0 mostrado
    const r = $("regua");
    Object.assign(r.style, {
      top: CEU + ENTRADA * K + "px", height: (FUNDO - ENTRADA) * K + "px",
      background: `repeating-linear-gradient(to bottom, rgba(243,233,220,.35) 0 1px, transparent 1px ${50 * K}px) right / 8px 100% no-repeat`,
    });
    let marcas = "";
    for (let m = 1000; m < FUNDO; m += 1000) marcas += `<span style="top:${m * K}px">${fmt(m)}</span>`;
    r.innerHTML = marcas;

    tunel.style.top = CEU + "px";
    maquina.innerHTML = MAQUINA;
    motor = Maquina.motor(maquina, document.querySelector(".cena"));
    tatuFora.innerHTML = TATU;
    ligarRig();
  }

  function medir() {
    H = window.innerHeight;
    yt = Math.round(Math.max(H * 0.44, 250));
    document.documentElement.style.setProperty("--yt", yt + "px");
    // buraco (03/12, "B + C" do laboratório): quase da largura da cabine; refeito quando a máquina muda de tamanho
    const L = Math.round(maquina.offsetWidth * .59);
    if (L !== larguraTunel) {
      larguraTunel = L;
      const t = Maquina.tunel(L);
      Object.assign(tunel.style, { width: t.W + "px", marginLeft: -t.W / 2 + "px", backgroundImage: t.url });
    }
    tatuFora.style.top = CEU - tatuFora.offsetHeight * 0.98 - innerWidth * 0.012 + "px";   // pés acima da faixa de areia da borda (ela cresce com a largura)
  }

  // põe a máquina em maqY (tela) com a ponta da broca a d metros de profundidade
  // opacidade do escuro a d metros (interpola a tabela ESCURO)
  function escuroEm(d) {
    for (let i = 1; i < ESCURO.length; i++) {
      const [m0, a0] = ESCURO[i - 1], [m1, a1] = ESCURO[i];
      if (d <= m1) return a0 + (a1 - a0) * Math.max(0, (d - m0) / (m1 - m0));
    }
    return ESCURO[ESCURO.length - 1][1];
  }
  function posicionar(d, maqY, dur) {
    const ponta = maqY + meiaMaq() * 0.96;
    [mundo, maquina, tunel, escuro, farol].forEach(e => e.style.transitionDuration = dur + "ms");
    mundo.style.transform = `translateY(${ponta - (CEU + d * K)}px)`;
    escuro.style.setProperty("--luz-y", d * K - meiaMaq() * 0.96 + "px");   // farol no centro da máquina
    farol.style.top = CEU + d * K - meiaMaq() * 0.96 + "px";
    farol.style.opacity = Math.min(1, escuroEm(d) / .45);                   // de dia não tem farol; acende conforme escurece
    maquina.style.setProperty("--maqy", maqY + "px");
    maquina.style.setProperty("--sup", Math.max(0, 1 - Math.max(0, d) / 500).toFixed(3));   // noite: só escurece perto da superfície; embaixo manda o farol
    tunel.style.height = Math.max(0, d * K) + "px";   // vai até a ponta da broca (o fim do buraco tem o formato dela)
  }
  const maqInicio = () => H * 0.78 - meiaMaq() * 0.96;
  const PARADA = () => -meiaMaq() * 2 * 0.06 / K;   // na tela inicial a máquina fica pendurada no pórtico, com a ponta um pouco acima do chão

  // a tela treme durante a descida; quanto mais rara a resposta, mais forte
  const TREMOR = [0, 1, 2, 3.5, 5, 7, 10];
  function tremer(px, dur) {
    if (!px || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const quadros = [], n = Math.max(6, Math.round(dur / 45));
    for (let k = 0; k <= n; k++) {
      const a = k === n ? 0 : px * Math.sin(Math.PI * Math.min(1, k / n * 1.4));   // cresce rápido e some no fim
      quadros.push({ transform: `translate(${(Math.random() * 2 - 1) * a}px, ${(Math.random() * 2 - 1) * a}px)` });
    }
    document.querySelector(".cena").animate(quadros, { duration: dur, easing: "linear" });
  }

  // câmera (07/12, fila de melhorias nº 5, ideia do Adriel): quando a broca começa a girar, a câmera aproxima
  // da máquina, fica perto enquanto ela fura e volta quando ela para. Mais rara a resposta, mais perto
  // (Cascalho ~4%, Pepita ~14%). Vai no "scale" da cena, que não briga com o "transform" da tremida. ?camera=0 desliga.
  const CAMERA = new URLSearchParams(location.search).get("camera") !== "0";
  const cena = document.querySelector(".cena");
  function camera(dur, tremor) {
    if (!CAMERA || calmo() || !tremor) return;
    const z = .03 + tremor * .011;   // TREMOR vai de 1 (Cascalho) a 10 (Pepita)
    const r = maquina.getBoundingClientRect();
    cena.style.transformOrigin = `${r.left + r.width / 2}px ${yt}px`;   // centro da máquina (ela fica parada na tela)
    const VOLTA = 650, total = dur + VOLTA, o = ms => Math.min(1, ms / total);
    cena.animate([
      { scale: "1", easing: "cubic-bezier(.2,.7,.3,1)" },
      { scale: `${1 + z}`, offset: o(Math.min(450, dur * .3)) },
      { scale: `${1 + z}`, offset: o(dur), easing: "ease-in-out" },
      { scale: "1" },
    ], { duration: total });
  }

  // contagem antes de abrir a categoria, no lugar da pergunta (03/12): "Começando em 3, 2, 1"
  function contagem(depois) {
    const d = $("categoria"); let n = 3;
    d.classList.add("conta"); d.textContent = `Começando em ${n}`; Som.conta(n);
    const t = setInterval(() => {
      if (--n) { d.textContent = `Começando em ${n}`; Som.conta(n); return; }
      clearInterval(t); depois();
    }, 450);
  }

  // linhas de cada nível no caminho da descida (03/12): de Cascalho até o nível da resposta, a partir de "de" metros
  function tracaLinhas(de, nivel) {
    const box = $("linhas");
    box.innerHTML = "";
    return NIVEIS.slice(1, nivel + 1).map((n, k) => {
      const el = document.createElement("div");
      el.className = "l" + (k + 1);
      el.style.top = CEU + (de + n.m) * K + "px";
      el.innerHTML = `<span>${n.nome}</span>`;
      box.appendChild(el);
      return { el, k: k + 1 };
    });
  }
  function apagaLinhas() {
    const box = $("linhas");
    [...box.children].forEach(l => l.classList.add("sai"));
    setTimeout(() => box.querySelectorAll(".sai").forEach(l => l.remove()), 400);
  }

  // desce até "alvo" metros e chama "depois" quando a máquina para;
  // cada linha de "marcos" acende e faz um "tic" quando a ponta da broca passa por ela
  function descer(alvo, depois, tremor = 0, marcos = []) {
    const de = prof, dur = Math.min(3200, 1200 + (alvo - de) * K * 0.6);
    prof = alvo;
    posicionar(alvo, yt, dur);
    maquina.classList.add("cavando");
    // calor da broca: quanto mais fundo nesta descida, mais quente (Pepita = incandescente)
    if (alvo > de) { motor.liga(Math.pow(Math.min(1, (alvo - de) / 3500), .75), dur); Som.broca(dur / 1000); }

    tremer(tremor, dur);
    camera(dur, tremor);
    const t0 = performance.now(), el = $("prof");
    const passo = agora => {
      const x = Math.min(1, (agora - t0) / dur);
      const e = x < .5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
      el.textContent = fmt(mostrado(de + (alvo - de) * e));
      motor.rocha = de + (alvo - de) * e > ROCHA;
      const rm = maquina.getBoundingClientRect(), ponta = rm.top + rm.height * .98;   // onde a ponta está na tela (a câmera mexe nela)
      marcos.forEach(m => {
        if (m.foi || (x < 1 && m.el.getBoundingClientRect().top > ponta + 1)) return;
        m.foi = true; m.el.classList.add("passou");   // sem som: na descida toca só a broca (o tique das linhas é na queda da palavra)
      });
      if (x < 1) requestAnimationFrame(passo);
      else {
        motor.desliga(); maquina.classList.remove("cavando");
        if (alvo > de) quica(Math.min(1.6, .6 + tremor / 8));
        depois();
      }
    };
    requestAnimationFrame(passo);
  }

  // ---------- painel ----------
  // manômetro (07/12): riscos a cada 5 s e zona vermelha nos últimos 5; a agulha anda 240° (de -120 a +120)
  const GIRO = 240;
  (() => {
    const ang = t => (-120 + GIRO * t / TEMPO) * Math.PI / 180, p = (a, r) => [33 + r * Math.sin(a), 33 - r * Math.cos(a)];
    let h = "";
    for (let t = 0; t <= TEMPO; t += 5) {
      const [x1, y1] = p(ang(t), 25), [x2, y2] = p(ang(t), t % TEMPO ? 21 : 19);
      h += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke-width="${t % TEMPO ? 1.5 : 2.5}"/>`;
    }
    $("riscos").innerHTML = h;
    const [ax, ay] = p(ang(TEMPO - 5), 24.5), [bx, by] = p(ang(TEMPO), 24.5);
    $("zona").setAttribute("d", `M${ax} ${ay} A24.5 24.5 0 0 1 ${bx} ${by}`);
  })();
  function agulha(frac) { $("agulha").setAttribute("transform", `rotate(${-120 + GIRO * frac} 33 33)`); }
  function pintaProgresso() {
    $("prog").innerHTML = cats.map((_, k) =>
      k < jogadas.length && jogadas[k].chegou !== false ? `<i class="f" title="${NIVEIS[jogadas[k].nivel].nome}">${gema(jogadas[k].nivel)}</i>`
        : `<i class="${k === i && fase === "jogo" ? "agora" : ""}"></i>`).join("");
  }
  function pintaPontos() {
    const b = $("pts");
    b.textContent = total();
    b.classList.remove("sobe"); void b.offsetWidth; b.classList.add("sobe");
  }

  // ---------- partida ----------
  function preparaCampo() {
    // durante a contagem o campo fica escondido (07/12): só aparece junto com a pergunta, em abrir()
    $("form").hidden = false; $("form").classList.add("espera"); $("proxima").hidden = true;
    $("msg").textContent = ""; $("msg").className = "msg"; $("sugestao").hidden = true;
    $("categoria").textContent = "";
    $("num").textContent = `Categoria ${i + 1} de ${cats.length}`;
    const c = $("campo");
    c.value = ""; c.blur();
    $("segundos").textContent = TEMPO; agulha(0);
    $("relogio").classList.remove("urgente");
    // painel volta à pergunta: some o resultado e a plaquinha
    $("pergunta").style.visibility = ""; $("res").hidden = true;
    $("placa").className = "placa"; $("placa").innerHTML = "";
  }

  function comecar() {
    Som.comeca();
    i = 0; jogadas = []; recusadas = []; prof = 0;
    setFase("jogo"); mostra("jogo"); pintaProgresso();
    $("pts").textContent = "0"; $("prof").textContent = fmt(0);
    preparaCampo();
    pulaNaMaquina(() => {
      maquina.classList.remove("vazia"); quica(1.2); Som.pousa();
      const r = $("rosto");
      if (!calmo()) r.animate([{ transform: "translateY(70%)" }, { transform: "translateY(-6%)", offset: .7 }, { transform: "none" }],
        { duration: 380, easing: "cubic-bezier(.2,.8,.3,1)" });
      setTimeout(() => { descer(ENTRADA, () => {}); contagem(abrir); }, 420);
    });
  }

  function abrir() {
    const c = cats[i];
    poeRosto("sorri");
    pintaProgresso();
    $("categoria").classList.remove("conta"); $("categoria").textContent = c.titulo;
    Som.pergunta();
    $("dica").hidden = false;
    $("form").classList.remove("espera");
    $("campo").placeholder = "digite uma resposta…";
    $("campo").value = "";
    $("campo").focus({ preventScroll: true });
    aberta = true;
    fim = Date.now() + TEMPO * 1000;
    clearInterval(timer); timer = setInterval(tique, 100); tique();
  }

  function tique() {
    const resta = Math.max(0, fim - Date.now());
    agulha(1 - resta / (TEMPO * 1000));   // manômetro (07/12): substitui o relógio e a barra
    $("segundos").textContent = Math.ceil(resta / 1000);
    $("relogio").classList.toggle("urgente", resta < 5000);
    if (resta === 0) fechar(null);
  }

  function chutar(e) {
    e.preventDefault();
    if (!aberta) return;
    const texto = $("campo").value;
    if (!texto.trim()) return;
    // termo amplo demais (07/12, ideia do Adriel): "cobra" → "Qual cobra?", sem contar como recusa
    const vago = (cats[i].vago || []).some(v => Corretor.norm(v) === Corretor.norm(texto));
    if (vago) {
      $("msg").innerHTML = `Qual ${texto.trim().toLowerCase().replace(/</g, "&lt;")}? Seja mais específico.`;
      $("msg").className = "msg"; $("sugestao").hidden = true;
      $("campo").select(); Som.aviso();
      return;
    }
    const r = Corretor.verificar(texto, cats[i]);
    // erro de digitação (04/12, como no Krillion): corrige no campo e espera outro Enter para confirmar
    if (r && r.corrigido) {
      const esc = t => t.replace(/&/g, "&amp;").replace(/</g, "&lt;");
      $("sugestao").innerHTML = `<span class="de">“${esc(texto.trim())}”</span> → <b>“${esc(r.forma)}”</b>`
        + `<small>Enter de novo para confirmar · ou edite</small>`;
      $("sugestao").hidden = false;
      $("msg").textContent = ""; $("msg").className = "msg";
      const f = $("campo"); f.value = r.forma; f.setSelectionRange(r.forma.length, r.forma.length);
      Som.aviso();
      return;
    }
    if (!r || r.ambiguo) {
      if (!r) (recusadas[i] = recusadas[i] || []).push(texto.trim());
      $("msg").innerHTML = r ? "Perto de mais de uma resposta. Escreva certinho."
        : `Só terra: <b>${texto.trim().replace(/</g, "&lt;")}</b>`;
      $("msg").className = "msg ruim";
      const f = $("campo"); f.classList.remove("treme"); void f.offsetWidth; f.classList.add("treme");
      f.select(); Som.terra();   // baquezinho de terra (som-pepita.js)
      return;
    }
    fechar(r, texto.trim());
  }

  function fechar(r, digitado) {
    aberta = false; clearInterval(timer);
    const c = cats[i];
    const pepita = r && r.resposta.nome === c.pepita;
    const nivel = !r ? 0 : pepita ? 6 : r.resposta.nivel;
    const n = NIVEIS[nivel];
    jogadas.push({ nivel, pts: n.pts, m: n.m, nome: r ? r.resposta.nome : null, chegou: false });   // chegou: a gema já encaixou no porta-gemas

    const origem = $("campo").getBoundingClientRect();
    $("msg").textContent = ""; $("sugestao").hidden = true;
    $("campo").blur();

    // avisa quando corrigiu ou valeu por apelido (bergamota -> Tangerina)
    const corrigido = r && Corretor.norm(digitado) !== Corretor.norm(r.resposta.nome.replace(/\(.*?\)/g, ""));
    // a palavra cai, aparece o nível, os pontos sobem e o tatu desce na hora
    const depois = () => {
      revelar(nivel, r ? r.resposta.nome : null, corrigido ? digitado : null);
      const t0 = performance.now();
      poeRosto(ROSTO[nivel]);
      // quando a broca para, a gema sai da plaquinha e voa até o porta-gemas (dá tempo de a placa sair e o carimbo bater)
      const final = () => { if (pepita) festa(); mostraBotao(); };
      const pronto = () => setTimeout(() => voa(nivel, final), nivel ? Math.max(0, 1700 - (performance.now() - t0)) : 0);
      // o som do material toca quando a broca chega lá embaixo (som-pepita.js); sem descida (só terra), na hora
      if (n.m) descer(prof + n.m, () => { Som.nivel(nivel); pronto(); }, TREMOR[nivel], tracaLinhas(prof, nivel)); else { Som.nivel(nivel); pronto(); }
    };
    if (r) { Som.enviar(); cair(r.resposta.nome, nivel, origem, depois); } else depois();
  }

  // a palavra cai do campo até a linha do nível dela
  function cair(palavra, nivel, origem, depois) {
    const poco = $("poco"), q = $("queda");
    const topo = noPC() ? $("jogo").getBoundingClientRect().bottom + 40 :   // abaixo do painel (07/12), senão ele cobre a linha do Cascalho
      yt + meiaMaq() + 34, base = H - 36, passo = (base - topo) / 5;
    poco.innerHTML = NIVEIS.slice(1).map((n, k) =>
      `<div class="l${k + 1}" style="top:${topo + passo * k}px"><span>${n.nome}</span></div>`).join("");
    poco.classList.add("on");
    const alvo = topo + passo * (nivel - 1) - 30;
    q.textContent = palavra; q.hidden = false;
    const anim = q.animate([
      { top: origem.top + "px", easing: "cubic-bezier(.55,0,1,.45)" },   // gravidade
      { top: alvo + "px", offset: .82, easing: "ease-out" },              // quique
      { top: alvo - 8 + "px", offset: .91, easing: "ease-in" },
      { top: alvo + "px" },
    ], { duration: 520 + nivel * 90, fill: "forwards" });
    anim.onfinish = () => {
      Som.linha(Math.min(nivel, 5));   // um sininho só, no tom da camada onde a palavra parou (a queda é rápida demais para um por linha)
      poco.children[nivel - 1].classList.add("aqui");
      setTimeout(() => {
        poco.classList.remove("on"); q.hidden = true; anim.cancel();
        depois();
      }, 450);
    };
  }

  // revelação no painel (07/12): o visor mostra a resposta e a frase; a plaquinha sai pela fenda
  // com a gema, o nível, pontos e metros, a etiqueta da categoria e o carimbo da raridade
  function revelar(nivel, nome, digitado) {
    const n = NIVEIS[nivel], res = $("res"), p = $("placa");
    $("pergunta").style.visibility = "hidden";   // some, mas guarda a altura do visor
    res.innerHTML = `<div class="nome c${nivel}"></div>` + (digitado ? "<small></small>" : "") + `<div class="frase"></div>`;
    // sem resposta (tempo esgotado), a frase vai no lugar dela: "tempo esgotado" já está na plaquinha
    res.querySelector(".nome").textContent = nome || sorteia(n.frases);
    if (digitado) res.querySelector("small").textContent = `você escreveu "${digitado}"`;
    // nunca revelar a Pepita nem outras respostas: a curiosidade faz parte do jogo
    res.querySelector(".frase").textContent = nome ? sorteia(n.frases) : "";
    res.hidden = false;
    p.innerHTML = `<i class="furo e"></i><i class="furo d"></i><div class="encaixe">${gema(nivel)}</div>
      <div class="gravado">${n.nome}</div><div class="linha2">+${n.pts} PTS · ▼ ${fmt(n.m).toUpperCase()}</div>
      <div class="tag"><span>Nº</span>${i + 1}</div>` + (nivel ? `<div class="carimbo" style="color:${TINTA[nivel]}">${RARO[nivel]}</div>` : "");
    p.className = "placa";
    setTimeout(() => p.classList.add("sai"), 250);
    if (nivel) setTimeout(() => { p.querySelector(".carimbo").classList.add("bate"); balanca($("jogo"), 3); }, 1000);
  }

  // a gema sai do encaixe da plaquinha e voa em arco até o losango da categoria; lá encaixa, solta terra e soma os pontos
  function voa(nivel, depois) {
    const k = jogadas.length - 1;   // a jogada que acabou de fechar
    const chega = () => { jogadas[k].chegou = true; pintaProgresso(); pintaPontos(); };
    const origem = $("placa").querySelector(".encaixe .gm");
    if (!nivel || !origem || calmo()) { chega(); return depois(); }
    const a = origem.getBoundingClientRect(), b = $("prog").children[k].getBoundingClientRect();
    const g = document.createElement("img"); g.src = origem.querySelector("img").src; g.className = "voando";
    g.style.cssText = `left:${a.left}px;top:${a.top}px;width:${a.width}px;height:${a.height}px;object-fit:contain`;
    document.body.appendChild(g); origem.classList.add("saiu");
    const x2 = b.left + b.width / 2 - (a.left + a.width / 2), y2 = b.top + b.height / 2 - (a.top + a.height / 2);
    const x1 = x2 * .15 + 60, y1 = Math.min(0, y2) - 140;   // ponto de controle: sobe primeiro e faz a curva
    const s2 = 26 / a.width, dur = 900, t0 = performance.now(), cor = NIVEIS[nivel].cor;
    let ult = 0;
    const passo = agora => {
      const t = Math.min(1, (agora - t0) / dur);
      const e = t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2, u = 1 - e;
      const x = 2 * u * e * x1 + e * e * x2, y = 2 * u * e * y1 + e * e * y2;
      const s = t < .18 ? 1 + .35 * Math.sin(t / .18 * Math.PI / 2) : 1.35 + (s2 - 1.35) * ((t - .18) / .82);   // quica ao sair e encolhe
      g.style.transform = `translate(${x}px,${y}px) scale(${s}) rotate(${e * 360}deg)`;
      if (agora - ult > 28 && t < .95) {   // rastro de brilho
        ult = agora; const r = document.createElement("i"); r.className = "rastro"; r.style.setProperty("--cor", cor);
        r.style.left = a.left + a.width / 2 + x - 4 + "px"; r.style.top = a.top + a.height / 2 + y - 4 + "px";
        document.body.appendChild(r); setTimeout(() => r.remove(), 520);
      }
      if (t < 1) return requestAnimationFrame(passo);
      g.remove(); chega(); Som.encaixe();
      const el = $("prog").children[k]; el.style.setProperty("--cor", cor); el.classList.add("encaixa");
      terra(el); balanca($("porta"), 2);
      depois();
    };
    requestAnimationFrame(passo);
  }
  // terrinha que se solta quando a gema encaixa, como se batesse na parede
  function terra(slot) {
    const r = slot.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const cores = ["#8a5a3a", "#a86b45", "#6e4630", "#c48a5a"];
    for (let k = 0; k < 22; k++) {
      const p = document.createElement("i"), t = 3 + Math.random() * 5;
      p.className = "terra"; p.style.cssText = `width:${t}px;height:${t}px;left:${cx - t / 2}px;top:${cy - t / 2}px;background:${cores[k % 4]}`;
      document.body.appendChild(p);
      const ang = Math.PI * (1.1 + Math.random() * .8), v = 20 + Math.random() * 34;
      const dx = Math.cos(ang) * v * (Math.random() < .5 ? -1 : 1), dy = Math.sin(ang) * v, cai = 70 + Math.random() * 80;
      p.animate([{ transform: "translate(0,0)", opacity: 1 },
        { transform: `translate(${dx * .6}px,${dy * .6}px)`, opacity: 1, offset: .25 },
        { transform: `translate(${dx}px,${dy + cai}px) rotate(${Math.random() * 360}deg)`, opacity: 0 }],
        { duration: 650 + Math.random() * 400, easing: "cubic-bezier(.3,.1,.7,1)", fill: "forwards" }).onfinish = () => p.remove();
    }
  }
  function balanca(el, px) {
    if (!calmo()) el.animate([{ transform: "none" }, { transform: `translateY(${px}px)` }, { transform: "none" }], { duration: 160 });
  }

  function mostraBotao() {
    const b = $("proxima");
    b.textContent = i === cats.length - 1 ? "VER RESULTADO ▼" : "CAVAR ▼";
    b.hidden = false;
    setTimeout(() => b.focus({ preventScroll: true }), 50);
  }

  function proxima() {
    Som.toque();
    $("proxima").hidden = true;
    apagaLinhas();
    if (++i < cats.length) {
      preparaCampo();
      contagem(abrir);
    } else {
      $("proxima").hidden = true; $("categoria").textContent = ""; $("num").textContent = "";
      terminar();
    }
  }

  function festa() {
    Som.fim(true);
    const f = $("festa"); f.hidden = false;
    $("festagema").innerHTML = gema(6, true);
    for (let k = 0; k < 32; k++) {
      const p = document.createElement("i");
      const ang = Math.random() * Math.PI * 2, dist = 120 + Math.random() * 180;
      p.style.setProperty("--x", Math.cos(ang) * dist + "px");
      p.style.setProperty("--y", Math.sin(ang) * dist + "px");
      p.style.animationDelay = Math.random() * 0.2 + "s";
      f.appendChild(p);
    }
    setTimeout(fechaFesta, 2400);
  }
  function fechaFesta() {
    const f = $("festa"); f.hidden = true; f.querySelectorAll("i").forEach(p => p.remove());
  }
  $("festa").addEventListener("click", fechaFesta);

  // GoatCounter (08/12): conta o fim da partida do dia uma vez por navegador. Sem cookie e sem dado pessoal.
  function contaFim(jogo,dia,nota){try{const k="gc-"+jogo+"-"+dia;if(localStorage.getItem(k))return;localStorage.setItem(k,"1")}catch(e){return}
    const vai=()=>{if(window.goatcounter&&goatcounter.count)goatcounter.count({path:jogo+"/pontos-"+nota,title:jogo+" #"+dia,event:true})};
    window.goatcounter&&goatcounter.count?vai():addEventListener("load",vai)}
  function terminar() {
    setFase("fim"); mostra(null); pintaProgresso();
    contaFim("pepita", DIA + 1, String(Math.floor(total() / 100) * 100).padStart(4, "0"));   // faixas de 100 pontos
    const max = Math.max(...jogadas.map(j => j.nivel));
    $("total").textContent = total();
    $("descida").innerHTML = graficoDescida();
    const rara = max ? jogadas.find(j => j.nivel === max) : null;
    $("nums").innerHTML = `<div><b>${fmt(mostrado(prof)).replace(" m", "<small> m</small>")}</b><span>Profundidade</span></div>`
      + `<div><b>${jogadas.filter(j => j.nivel >= 5).length}</b><span>Ouros e pepitas</span></div>`
      + `<div><b class="nome" style="color:${rara ? NIVEIS[max].cor : "var(--apagado)"}">${rara ? esc(rara.nome) : "—"}</b>`
      + `<span>${rara ? "Mais rara · " + NIVEIS[max].nome : "Não cavou nada hoje"}</span></div>`;
    $("placar").innerHTML = jogadas.map((j, k) =>
      `<li>${gema(j.nivel)}<div><small>${cats[k].titulo}</small><span class="r c${j.nivel}">${j.nome || "—"}</span>`
      + (j.nivel ? "" : `<button class="achou" data-k="${k}">achou que valia?</button>`)
      + `</div><b>+${j.pts}</b></li>`).join("");
    $("fb-pergunta").innerHTML = "<option>Nenhuma específica</option>" + cats.map(c => `<option>${c.titulo}</option>`).join("");
    $("tatufim").src = M + (total() >= 600 ? "tatu-festa.webp" : "tatu-ombros.webp");
    $("fim").hidden = false;
    Som.fim(total() >= 600);
  }

  // ---------- gráfico da descida (08/12) ----------
  // O caminho da máquina em degraus: anda uma categoria, desce os metros que cavou. No fundo, as camadas do jogo.
  // A escala acompanha a partida (mínimo 7.000 m) para uma partida fraca não virar um risquinho.
  const CAMADAS = [[0, "AREIA", "#8a6a45"], [860, "TERRA", "#5c3f2a"], [1710, "LENÇOL FREÁTICO", "#2f4650"],
    [5120, "ROCHA", "#3b3a40"], [10710, "LAVA", "#5a1e12"]];
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  function graficoDescida() {
    const W = 700, H = 360, x0 = 20, x1 = W - 110, top = 30, base = H - 30, dx = (x1 - x0) / jogadas.length;
    const soma = [0]; jogadas.forEach(j => soma.push(soma[soma.length - 1] + j.m));
    const tot = soma[soma.length - 1], escala = Math.max(tot, 7000) * 1.08;
    const Y = m => top + m / escala * (base - top);
    let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Gráfico da descida: ${fmt(tot)}"><defs>`
      + [4, 5, 6].map(n => `<radialGradient id="gd${n}"><stop offset="0" stop-color="${NIVEIS[n].cor}" stop-opacity=".55"/><stop offset="1" stop-color="${NIVEIS[n].cor}" stop-opacity="0"/></radialGradient>`).join("") + "</defs>";
    CAMADAS.forEach(([m, nome, c], i) => {
      if (m > escala) return;
      const fim = i + 1 < CAMADAS.length ? Math.min(CAMADAS[i + 1][0], escala) : escala;
      s += `<rect x="0" y="${Y(m)}" width="${W}" height="${Y(fim) - Y(m)}" fill="${c}" opacity=".45"/>`
        + `<text x="${W - 8}" y="${Y(m) + 15}" text-anchor="end" class="cam">${nome}</text>`;
    });
    s += `<path d="M0 ${top} H${W}" stroke="#c9a77a" stroke-width="3"/>`;
    let d = `M${x0} ${Y(0)}`;
    jogadas.forEach((j, k) => { const xa = x0 + dx * (k + 1); d += ` H${xa - dx * .35} V${Y(soma[k + 1])} H${xa}`; });
    s += `<path d="${d}" fill="none" stroke="#120c09" stroke-width="10" stroke-linejoin="round" opacity=".9"/>`
      + `<path d="${d}" fill="none" stroke="#f3e9dc" stroke-width="2" stroke-linejoin="round" opacity=".7"/>`;
    jogadas.forEach((j, k) => {
      const x = x0 + dx * (k + 1) - dx * .35, y = Y(soma[k + 1]), n = j.nivel;
      s += `<text x="${x - dx * .3}" y="${Y(soma[k]) - 8}" text-anchor="middle" class="num">${k + 1}</text>`;
      s += n ? (n >= 4 ? `<circle cx="${x}" cy="${y}" r="23" fill="url(#gd${n})"/>` : "")
          + `<image href="img/gemas/${n}.webp" x="${x - 13}" y="${y - 13}" width="26" height="26"/>`
        : `<circle cx="${x}" cy="${y}" r="8" fill="none" stroke="#8a8178" stroke-width="2" stroke-dasharray="4 3"/>`;
      s += `<text x="${x}" y="${y + 26}" text-anchor="middle" class="nm" fill="${n ? NIVEIS[n].cor : "#8a8178"}">${j.nome ? esc(j.nome) : "—"}</text>`;
    });
    s += `<text x="${x0 + dx * jogadas.length + 8}" y="${Y(tot) + 5}" class="tot">▼ ${fmt(tot)}</text>`;
    return s + "</svg>";
  }

  function texto() {
    return `Pepita ⛏️ #1\n${jogadas.map(j => NIVEIS[j.nivel].emoji).join("")}\n${total()} pontos · ${fmt(mostrado(prof))}\n${location.href.split("#")[0]}`;
  }

  async function compartilhar() {
    const t = texto();
    try {
      if (navigator.share) await navigator.share({ text: t });
      else { await navigator.clipboard.writeText(t); $("msgfim").textContent = "Copiado!"; }
    } catch (e) { /* cancelou */ }
  }

  // ---------- sugestões e feedback (04/12) ----------
  // endereço do App da Web do Apps Script (planilha do Adriel). Vazio = ainda não ligado.
  const FEEDBACK_URL = "https://script.google.com/macros/s/AKfycbxZWEa19qAY0OAY2O31fN2Lb9b-ff_urnE2cmnpEqGX-RptNQrfNyDfR7OYRfdBkOjC3A/exec";
  const PLACEHOLDER = {
    "Uma resposta válida não foi aceita": "Qual resposta deveria ter valido?",
    "Ideia de categoria": "Ex.: um tipo de queijo, uma novela da Globo…",
    "Raridade ou pontuação estranha": "Qual resposta estava no nível errado?",
    "Algo quebrou": "O que aconteceu? Celular ou computador?",
    "Outra coisa": "O que você mudaria ou acrescentaria?",
  };
  const LIMITE_DIA = 5;   // envios por navegador por dia

  function contaEnvios(soma) {
    const hoje = new Date().toISOString().slice(0, 10);
    let c = {};
    try { c = JSON.parse(localStorage.getItem("pepita-fb") || "{}"); } catch (e) {}
    if (c.dia !== hoje) c = { dia: hoje, n: 0 };
    if (soma) { c.n++; localStorage.setItem("pepita-fb", JSON.stringify(c)); }
    return c.n;
  }

  // "achou que valia?" no placar: desce até a seção com tudo preenchido
  function achouQueValia(k) {
    $("fb-tipo").value = "Uma resposta válida não foi aceita";
    $("fb-pergunta").value = cats[k].titulo;
    const tentou = recusadas[k] || [];
    $("fb-texto").value = tentou.length ? `Tentei: ${tentou.join(", ")}` : "";
    $("fb-texto").placeholder = PLACEHOLDER[$("fb-tipo").value];
    $("fb-conta").textContent = $("fb-texto").value.length;
    $("sugestoes").scrollIntoView({ behavior: calmo() ? "auto" : "smooth", block: "start" });
    setTimeout(() => { const t = $("fb-texto"); t.focus({ preventScroll: true }); t.setSelectionRange(t.value.length, t.value.length); }, 450);
  }

  async function enviarFeedback(e) {
    e.preventDefault();
    const msg = $("fb-msg"), texto = $("fb-texto").value.trim();
    msg.className = "msg";
    if (!texto) { msg.textContent = "Escreva alguma coisa antes de enviar."; msg.className = "msg ruim"; return; }
    if (contaEnvios() >= LIMITE_DIA) { msg.textContent = "Já anotei bastante coisa sua hoje. Volte amanhã!"; return; }
    if (!FEEDBACK_URL) { msg.textContent = "O envio ainda não está ligado (versão de teste)."; msg.className = "msg ruim"; return; }
    // confirma na hora (04/12): o Apps Script leva ~2 s; só volta atrás se o envio falhar
    const dados = { dia: DIA + 1, tipo: $("fb-tipo").value, pergunta: $("fb-pergunta").value, texto, pontos: total(), site: $("fb-site").value };
    contaEnvios(true);
    // uma resposta por tipo (04/12): "escavação futura" só faz sentido para ideia de categoria
    const RESPOSTAS = {
      "Uma resposta válida não foi aceita": "Anotado! Vou conferir e, se valer, ela entra no banco. ⛏️",
      "Ideia de categoria": "Anotado! Pode aparecer numa escavação futura. ⛏️",
      "Raridade ou pontuação estranha": "Anotado! Vou dar uma olhada nessa raridade. 💎",
      "Algo quebrou": "Valeu por avisar! Vou tentar consertar. 🔧",
    };
    msg.textContent = RESPOSTAS[dados.tipo] || "Recebido, valeu! Vou ler com carinho. 🙌";
    $("fb-texto").value = ""; $("fb-conta").textContent = "0";
    Som.toque();
    try {
      // text/plain evita a checagem extra do navegador (CORS) que o Apps Script não responde
      const r = await fetch(FEEDBACK_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(dados) });
      if (!r.ok) throw new Error(r.status);
    } catch (err) {
      $("fb-texto").value = texto; $("fb-conta").textContent = texto.length;
      msg.textContent = "Ops, não deu para enviar. Tente de novo daqui a pouco."; msg.className = "msg ruim";
    }
  }

  $("placar").addEventListener("click", e => { const b = e.target.closest(".achou"); if (b) achouQueValia(+b.dataset.k); });
  $("fb-tipo").addEventListener("change", () => { $("fb-texto").placeholder = PLACEHOLDER[$("fb-tipo").value]; });
  $("fb-texto").addEventListener("input", () => { $("fb-conta").textContent = $("fb-texto").value.length; });
  $("sugestoes").addEventListener("submit", enviarFeedback);

  // volta para a superfície (só enquanto for teste)
  function deNovo() {
    Som.toque();
    $("fim").hidden = true; $("msgfim").textContent = ""; $("fb-msg").textContent = ""; $("fim").scrollTop = 0;
    prof = 0; setFase("inicio"); mostra("inicio"); $("linhas").innerHTML = "";
    posicionar(PARADA(), maqInicio(), 1600);
    maquina.classList.add("vazia");
    tatuFora.getAnimations().forEach(a => a.cancel());
    tatuFora.animate([{ transform: "translateY(-60px)", opacity: 0 }, { transform: "none", opacity: 1, offset: .7 }, { transform: "scale(1.08,.92)" }, { transform: "none" }],
      { duration: 700, delay: 1300, easing: "ease-out", fill: "backwards" });
  }

  // ---------- início ----------
  construirMundo();
  setFase("inicio");
  medir();
  posicionar(PARADA(), maqInicio(), 0);
  // pórtico de aço (03/12): 2 pilares + viga, a máquina presa pelo meio por uma garra; no início ela se solta e cai
  {
    maquina.classList.add("portico");
    const pilar = x => `<rect x="${x - 2}" y="136.5" width="16" height="3.5" rx="1" fill="#4b525c"/>
      <rect x="${x}" y="14" width="12" height="123" fill="#7d8692"/><rect x="${x + 8.5}" y="14" width="3.5" height="123" fill="#5f6772"/>
      <rect x="${x}" y="14" width="1.4" height="123" fill="#a7b0bb"/>
      ${[30, 60, 90, 120].map(y => `<circle cx="${x + 4.5}" cy="${y}" r="1" fill="#5f6772"/>`).join("")}`;
    mundo.insertAdjacentHTML("beforeend", `<svg class="portico-svg" style="top:calc(${CEU}px - var(--maq) * 1.4 - .6vw)" viewBox="0 0 150 140">
      ${pilar(17)}${pilar(121)}
      <rect x="13" y="6" width="124" height="11" rx="1.5" fill="#7d8692"/><rect x="13" y="13.5" width="124" height="3.5" fill="#5f6772"/>
      <rect x="13" y="6" width="124" height="1.4" fill="#a7b0bb"/>
      ${[22, 40, 58, 92, 110, 128].map(x => `<circle cx="${x}" cy="10.5" r="1" fill="#5f6772"/>`).join("")}
      <path d="M29 17 L37 17 L29 25 Z M121 17 L113 17 L121 25 Z" fill="#6a727d"/>
      <rect x="72" y="17" width="6" height="22" fill="#5f6772"/><rect x="72" y="17" width="1.3" height="22" fill="#8f98a3"/>
      <rect x="64" y="34" width="22" height="5" rx="1.5" fill="#4b525c"/></svg>`);
  }

  window.addEventListener("resize", () => {
    // com o teclado do celular aberto a altura muda: não mexe na cena
    if (document.activeElement === $("campo")) return;
    medir();
    posicionar(fase === "inicio" ? PARADA() : prof, fase === "inicio" ? maqInicio() : yt, 0);
  });

  $("jogar").addEventListener("click", comecar);
  $("form").addEventListener("submit", chutar);
  $("campo").addEventListener("input", () => { $("sugestao").hidden = true; });
  $("proxima").addEventListener("click", proxima);
  $("compartilhar").addEventListener("click", compartilhar);
  $("denovo").addEventListener("click", deNovo);

  // ---------- Como jogar + FAQ (04/12) ----------
  // os níveis saem de NIVEIS, então pontos novos aparecem aqui sozinhos
  const ajuda = $("janela-ajuda");
  $("ajuda-niveis").innerHTML = NIVEIS.slice(1).map((n, k) =>
    `<li>${gema(k + 1)}<span class="c${k + 1}">${n.nome}</span><small>${n.pts} pts</small></li>`).join("");
  function abrirAjuda() { if (!ajuda.open) { ajuda.showModal(); ajuda.scrollTop = 0; if (ambiente) ambiente.pausarPlanta(); } }
  function fecharAjuda() { if (ajuda.open) ajuda.close(); }
  ajuda.addEventListener("close", () => { if (ambiente) ambiente.soltarDepois(1500); try { localStorage.setItem("pepita-ajuda", "1"); } catch (e) {} });
  ajuda.addEventListener("click", e => { if (e.target === ajuda) fecharAjuda(); });   // clique fora da janela
  $("ajuda").addEventListener("click", () => { Som.toque(); abrirAjuda(); });
  $("ajuda-ok").addEventListener("click", fecharAjuda);
  $("ajuda-x").addEventListener("click", fecharAjuda);
  let vista = false;
  try { vista = localStorage.getItem("pepita-ajuda") === "1"; } catch (e) {}
  if (!vista) setTimeout(abrirAjuda, 600);   // 1ª visita: deixa a tela inicial aparecer antes
})();
