// Pepita: o corretor. Decide se o que o jogador digitou é uma resposta da categoria.
// Regras (spec, 02/12): ignora acento, maiúscula e letras especiais; aceita apelidos;
// tolera erro de digitação só em palavras maiores; se o erro fica perto de mais de
// uma resposta, só vale o acerto exato.
(() => {
  const ESPECIAIS = { "ß": "ss", "ø": "o", "æ": "ae", "œ": "oe", "ł": "l", "đ": "d", "ı": "i", "þ": "th", "ð": "d" };
  const ARTIGOS = /^(o|a|os|as|the|el|la|le|los|las|um|uma)\s+/;

  // "Mão-de-Buda!" -> "mao de buda"
  const norm = s => s.toLowerCase()
    .replace(/[ßøæœłđıþð]/g, c => ESPECIAIS[c])
    .normalize("NFD").replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, " ").trim();
  const junta = s => s.replace(/ /g, "");

  // todas as formas aceitas de uma resposta, já normalizadas e sem espaço
  const chaves = r => {
    const formas = [r.nome, r.nome.replace(/\(.*?\)/g, ""), ...r.apelidos];
    const out = new Set();
    for (const f of formas) {
      const n = norm(f); if (!n) continue;
      out.add(junta(n)); out.add(junta(n.replace(ARTIGOS, "")));
    }
    return [...out];
  };

  // quantos erros de digitação cada tamanho de palavra aguenta (rígido nas curtas)
  const tolerancia = n => n <= 5 ? 0 : n <= 9 ? 1 : 2;

  // distância de edição contando troca de duas letras vizinhas como 1 erro
  const distancia = (a, b) => {
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
      const c = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + c);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
    return d[a.length][b.length];
  };

  const cacheChaves = new WeakMap();
  const chavesDe = r => { if (!cacheChaves.has(r)) cacheChaves.set(r, chaves(r)); return cacheChaves.get(r); };

  // devolve { resposta, corrigido } | { ambiguo: true } | null
  const verificar = (texto, categoria) => {
    const n = norm(texto); if (!n) return null;
    const t = junta(n), t2 = junta(n.replace(ARTIGOS, ""));
    // 1) acerto exato sempre ganha
    for (const r of categoria.respostas) {
      const k = chavesDe(r);
      if (k.includes(t) || k.includes(t2)) return { resposta: r, corrigido: false };
    }
    // 2) erro de digitação: mesma primeira letra e dentro da tolerância
    const perto = new Set();
    for (const r of categoria.respostas) for (const k of chavesDe(r)) {
      const tol = tolerancia(k.length);
      if (!tol || k[0] !== t[0] || Math.abs(k.length - t.length) > tol) continue;
      if (distancia(t, k) <= tol) { perto.add(r); break; }
    }
    if (perto.size === 1) return { resposta: [...perto][0], corrigido: true };
    if (perto.size > 1) return { ambiguo: true };
    return null;
  };

  const api = { norm, verificar, distancia };
  if (typeof module !== "undefined") module.exports = api; else window.Corretor = api;
})();
