// Sabe Muito: efeitos sonoros dos jogos (01/12/2026).
// Tudo sintetizado na hora com Web Audio: nenhum arquivo de áudio para baixar.
// Uso: Som.acerto(), Som.quase(), Som.erro(), Som.fim(bom), Som.toque(); botão: <button id="som">.
(() => {
  const CHAVE = "sabemuito-som";
  let ligado = localStorage.getItem(CHAVE) !== "0";
  let ctx = null;
  const audio = () => {
    if (!ctx) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return null; ctx = new A(); }
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  };
  // uma nota: frequência, início (s a partir de agora), duração, timbre, volume, deslize até outra frequência
  const nota = (f, t0, dur, tipo = "triangle", vol = 0.18, ate = null) => {
    const c = audio(); if (!c) return;
    const t = c.currentTime + t0, o = c.createOscillator(), g = c.createGain();
    o.type = tipo; o.frequency.setValueAtTime(f, t);
    if (ate) o.frequency.exponentialRampToValueAtTime(ate, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur + 0.05);
  };
  const toca = fn => { if (ligado) try { fn(); } catch (e) {} };
  window.Som = {
    // acertou: arpejo alegre subindo (dó-mi-sol-dó)
    acerto: () => toca(() => [523, 659, 784, 1047].forEach((f, i) => nota(f, i * 0.07, i === 3 ? 0.35 : 0.14, "triangle", 0.2))),
    // passou perto: dois "plins" neutros
    quase: () => toca(() => { nota(587, 0, 0.12, "sine", 0.2); nota(740, 0.11, 0.2, "sine", 0.2); }),
    // errou: "uó-uó" descendo
    erro: () => toca(() => { nota(330, 0, 0.18, "square", 0.07, 260); nota(247, 0.2, 0.38, "square", 0.07, 160); }),
    // fim da rodada: fanfarra (bom) ou acorde murcho
    fim: bom => toca(() => bom
      ? [523, 659, 784, 1047, 784, 1047].forEach((f, i) => nota(f, i * 0.09, i === 5 ? 0.5 : 0.12, "triangle", 0.18))
      : [392, 370, 349].forEach((f, i) => nota(f, i * 0.16, i === 2 ? 0.45 : 0.15, "triangle", 0.15))),
    // toque leve ao escolher algo
    // Pepita: começar o jogo (motor subindo + acorde) e pergunta na tela (alerta de dois toques)
    comeca: () => toca(() => { nota(196, 0, 0.32, "sawtooth", 0.05, 392); [392, 494, 587, 784].forEach((f, i) => nota(f, 0.22 + i * 0.06, i === 3 ? 0.3 : 0.1, "triangle", 0.17)); }),
    pergunta: () => toca(() => { nota(988, 0, 0.09, "sine", 0.16); nota(1319, 0.1, 0.2, "sine", 0.16); }),
    toque: () => toca(() => nota(880, 0, 0.05, "sine", 0.08)),
    // Pepita: "tic" bem baixinho ao passar por cada linha de nível na descida (sobe um tom por nível)
    linha: k => toca(() => nota(520 * Math.pow(2, (k - 1) * 3 / 12), 0, 0.09, "sine", 0.05)),
  };
  // botão de ligar/desligar (qualquer <button id="som"> da página)
  // com data-svg (Pepita, 08/12) o botão ganha um alto-falante desenhado; sem isso fica o emoji (outros jogos)
  const ALTO = '<svg class="ico" viewBox="0.5 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z"/>';
  const SVG = on => ALTO + (on ? '<path d="M16 8.5a5 5 0 0 1 0 7l-1.3-1.3a3.2 3.2 0 0 0 0-4.4zM18.6 6a8.5 8.5 0 0 1 0 12l-1.3-1.3a6.7 6.7 0 0 0 0-9.4z"/>'
    : '<path d="m15.6 9.2 1.3-1.3 2.1 2.1 2.1-2.1 1.3 1.3-2.1 2.1 2.1 2.1-1.3 1.3-2.1-2.1-2.1 2.1-1.3-1.3 2.1-2.1z"/>') + "</svg>";
  const pinta = b => { if ("svg" in b.dataset) b.innerHTML = SVG(ligado); else b.textContent = ligado ? "🔊" : "🔇"; b.setAttribute("aria-label", ligado ? "Desligar o som" : "Ligar o som"); b.setAttribute("aria-pressed", String(!ligado)); };
  const liga = () => {
    const b = document.getElementById("som"); if (!b) return;
    pinta(b);
    b.addEventListener("click", () => { ligado = !ligado; localStorage.setItem(CHAVE, ligado ? "1" : "0"); pinta(b); if (ligado) Som.toque(); });
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", liga); else liga();
})();
