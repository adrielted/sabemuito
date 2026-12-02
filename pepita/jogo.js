// Pepita: protótipo jogável (bloco 2, 02/12/2026). Sem backend.
(() => {
  const TEMPO = 25;
  // nível 1..5 do !N; a Pepita é um nível à parte (6)
  const NIVEIS = [
    null,
    { nome: "Cascalho", pts: 10,  emoji: "🪨" },
    { nome: "Carvão",   pts: 25,  emoji: "⚫" },
    { nome: "Cobre",    pts: 50,  emoji: "🟠" },
    { nome: "Prata",    pts: 100, emoji: "⚪" },
    { nome: "Ouro",     pts: 200, emoji: "🟡" },
    { nome: "Pepita",   pts: 300, emoji: "✨" },
  ];
  const VAZIO = { nome: "Tempo esgotado", pts: 0, emoji: "❌" };

  const $ = id => document.getElementById(id);
  const cats = window.PEPITA_DIAS[0];
  let i = 0, fim = 0, timer = null, aberta = false, jogadas = [];

  const mostra = id => document.querySelectorAll(".tela").forEach(t => t.classList.toggle("ativa", t.id === id));

  // legenda dos níveis na entrada
  $("legenda").innerHTML = NIVEIS.slice(1).map((n, k) =>
    `<li class="n${k + 1}"><span>${n.emoji}</span>${n.nome}</li>`).join("");

  function comecar() {
    i = 0; jogadas = [];
    mostra("jogo"); abrir();
  }

  function abrir() {
    const c = cats[i];
    $("progresso").innerHTML = cats.map((_, k) =>
      `<span class="${k < i ? "feito n" + (jogadas[k].nivel || 0) : k === i ? "agora" : ""}"></span>`).join("");
    $("categoria").textContent = c.titulo;
    $("resultado").hidden = true;
    $("form").hidden = false;
    $("msg").textContent = ""; $("msg").className = "msg";
    $("campo").value = "";
    $("campo").focus();              // no mesmo toque, para o teclado do celular abrir
    aberta = true;
    fim = Date.now() + TEMPO * 1000;
    clearInterval(timer); timer = setInterval(tique, 100); tique();
  }

  function tique() {
    const resta = Math.max(0, fim - Date.now());
    $("barra").style.width = (resta / (TEMPO * 10)) + "%";
    $("segundos").textContent = Math.ceil(resta / 1000);
    document.querySelector(".relogio").classList.toggle("urgente", resta < 5000);
    if (resta === 0) fechar(null);
  }

  function chutar(e) {
    e.preventDefault();
    if (!aberta) return;
    const texto = $("campo").value;
    if (!texto.trim()) return;
    const r = Corretor.verificar(texto, cats[i]);
    if (!r || r.ambiguo) {
      $("msg").textContent = r ? "Perto de mais de uma resposta. Escreva certinho." : `"${texto.trim()}" não vale.`;
      $("msg").className = "msg ruim";
      const f = $("campo"); f.classList.remove("treme"); void f.offsetWidth; f.classList.add("treme");
      f.select(); Som.toque();
      return;
    }
    fechar(r, texto.trim());
  }

  function fechar(r, digitado) {
    aberta = false; clearInterval(timer);
    const c = cats[i];
    const pepita = r && r.resposta.nome === c.pepita;
    const nivel = !r ? 0 : pepita ? 6 : r.resposta.nivel;
    const n = NIVEIS[nivel] || VAZIO;
    jogadas.push({ nivel, pts: n.pts, nome: r ? r.resposta.nome : null });

    $("form").hidden = true; $("msg").textContent = "";
    $("selo").className = "selo n" + nivel;
    $("selo").innerHTML = `<span>${n.emoji}</span>${n.nome}`;
    $("resposta").innerHTML = !r ? "Não deu tempo." :
      `<b>${r.resposta.nome}</b>` +
      // avisa quando corrigiu ou quando valeu por apelido (bergamota -> Tangerina)
      (Corretor.norm(digitado) !== Corretor.norm(r.resposta.nome.replace(/\(.*?\)/g, ""))
        ? ` <small>(você escreveu "${digitado.replace(/</g, "&lt;")}")</small>` : "");
    $("pontos").textContent = `+${n.pts} pontos`;
    $("dica").innerHTML = pepita ? "Você achou a resposta mais rara da categoria!" : dica(c, r);
    $("resultado").hidden = false;
    $("proxima").textContent = i === cats.length - 1 ? "Ver resultado ▶" : "Próxima ▶";
    $("campo").blur();

    if (pepita) festa();
    else if (r) Som.acerto();
    else Som.erro();
  }

  // mostra o que dava para ter cavado
  function dica(c, r) {
    const ouros = c.respostas.filter(x => x.nivel === 5 && x.nome !== c.pepita && (!r || x !== r.resposta));
    const ex = ouros.sort(() => Math.random() - 0.5).slice(0, 2).map(x => x.nome);
    return `A Pepita era <b>${c.pepita}</b>.` + (ex.length ? `<br>Ouro: ${ex.join(", ")}.` : "");
  }

  function festa() {
    Som.fim(true);
    const f = $("festa"); f.hidden = false;
    for (let k = 0; k < 28; k++) {
      const p = document.createElement("i");
      const ang = Math.random() * Math.PI * 2, dist = 120 + Math.random() * 160;
      p.style.setProperty("--x", Math.cos(ang) * dist + "px");
      p.style.setProperty("--y", Math.sin(ang) * dist + "px");
      p.style.animationDelay = Math.random() * 0.2 + "s";
      f.appendChild(p);
    }
    setTimeout(() => { f.hidden = true; f.querySelectorAll("i").forEach(p => p.remove()); }, 2200);
  }
  $("festa").addEventListener("click", () => { $("festa").hidden = true; });

  function proxima() {
    Som.toque();
    if (++i < cats.length) abrir(); else terminar();
  }

  function terminar() {
    mostra("fim");
    const total = jogadas.reduce((s, j) => s + j.pts, 0);
    const max = Math.max(...jogadas.map(j => j.nivel));
    $("total").textContent = total;
    $("fundo").textContent = max ? `Mais fundo: ${NIVEIS[max].nome} ${NIVEIS[max].emoji}` : "Não cavou nada hoje.";
    $("placar").innerHTML = jogadas.map((j, k) => {
      const n = NIVEIS[j.nivel] || VAZIO;
      return `<li class="n${j.nivel}"><span>${n.emoji}</span><div><small>${cats[k].titulo}</small>${j.nome || "—"}</div><b>${j.pts}</b></li>`;
    }).join("");
    Som.fim(total >= 600);
  }

  function texto() {
    const total = jogadas.reduce((s, j) => s + j.pts, 0);
    return `Pepita ⛏️ #1\n${jogadas.map(j => (NIVEIS[j.nivel] || VAZIO).emoji).join("")}\n${total} pontos\n${location.href.split("#")[0]}`;
  }

  async function compartilhar() {
    const t = texto();
    try {
      if (navigator.share) await navigator.share({ text: t });
      else { await navigator.clipboard.writeText(t); $("msgfim").textContent = "Copiado!"; }
    } catch (e) { /* cancelou */ }
  }

  $("jogar").addEventListener("click", comecar);
  $("form").addEventListener("submit", chutar);
  $("proxima").addEventListener("click", proxima);
  $("compartilhar").addEventListener("click", compartilhar);
  $("denovo").addEventListener("click", comecar);
})();
