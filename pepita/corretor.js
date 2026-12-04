// Pepita: o corretor. Decide se o que o jogador digitou é uma resposta da categoria.
// Regras (spec, 02/12): ignora acento, maiúscula e letras especiais; aceita apelidos;
// tolera erro de digitação só em palavras maiores; se o erro fica perto de mais de
// uma resposta, a mais perto ganha; empate = só vale o acerto exato (04/12).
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
  // cada chave guarda a forma escrita de onde veio (para sugerir "bradesc" -> "Bradesco")
  const chaves = r => {
    const formas = [r.nome.replace(/\s*\(.*?\)/g, "").trim(), r.nome, ...r.apelidos];
    const out = new Map();
    for (const f of formas) {
      const n = norm(f); if (!n) continue;
      for (const k of [junta(n), junta(n.replace(ARTIGOS, ""))]) if (!out.has(k)) out.set(k, f);
    }
    return out;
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

  // devolve { resposta, corrigido, forma } | { ambiguo: true } | null
  // forma = como a resposta se escreve (a que ficou mais perto do que foi digitado)
  const verificar = (texto, categoria) => {
    const n = norm(texto); if (!n) return null;
    const t = junta(n), t2 = junta(n.replace(ARTIGOS, ""));
    // 1) acerto exato sempre ganha
    for (const r of categoria.respostas) {
      const k = chavesDe(r);
      const f = k.get(t) ?? k.get(t2);
      if (f !== undefined) return { resposta: r, corrigido: false, forma: f };
    }
    // 2) erro de digitação: mesma primeira letra e dentro da tolerância
    const perto = new Map();   // resposta -> { forma, d } mais perto
    for (const r of categoria.respostas) for (const [k, f] of chavesDe(r)) {
      const tol = tolerancia(k.length);
      if (!tol || k[0] !== t[0] || Math.abs(k.length - t.length) > tol) continue;
      const d = distancia(t, k);
      if (d <= tol && (!perto.has(r) || d < perto.get(r).d)) perto.set(r, { forma: f, d });
    }
    // a mais perto ganha (04/12: com o banco grande, "a era do glo" ficava perto de
    // "A Era do Gelo" e de "A Era do Gelo 2"); só o empate fica ambíguo
    if (!perto.size) return null;
    const min = Math.min(...[...perto.values()].map(p => p.d));
    const melhores = [...perto].filter(([, p]) => p.d === min);
    if (melhores.length > 1) return { ambiguo: true };
    const [[r, p]] = melhores;
    return { resposta: r, corrigido: true, forma: p.forma };
  };

  const api = { norm, verificar, distancia };
  if (typeof module !== "undefined") module.exports = api; else window.Corretor = api;
})();
