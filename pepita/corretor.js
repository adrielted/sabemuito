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

  // 3) pedaço do nome (07/12): "princesa kaguya" → "O Conto da Princesa Kaguya".
  // Palavras inteiras e em sequência, com 4+ letras fora as palavras vazias,
  // cobrindo pelo menos 1/3 das palavras do nome.
  // Mais de uma resposta: sugere a mais famosa (menor nível; empate = nome mais curto,
  // que costuma ser o original e não a continuação). Pescar com uma palavra solta só
  // entrega a resposta mais famosa, que vale pouco.
  const VAZIAS = new Set("o a os as um uma de da do das dos e em no na nos nas the of and to in para por com".split(" "));
  const cacheFormas = new WeakMap();
  const formasDe = r => {
    if (!cacheFormas.has(r)) cacheFormas.set(r, [r.nome, ...r.apelidos].map(f => [" " + norm(f) + " ", f]));
    return cacheFormas.get(r);
  };
  const pedaco = (n, categoria) => {
    const cheias = n.split(" ").filter(w => !VAZIAS.has(w));
    if (!cheias.length || cheias.join("").length < 4) return null;
    const alvos = [...new Set([n, n.replace(ARTIGOS, "")])].map(a => " " + a + " ");
    let melhor = null;
    for (const r of categoria.respostas) {
      // e cobre 1/3+ das palavras do nome ("mona" não puxa "Mission Mona Lisa")
      const achou = formasDe(r).find(([k]) => alvos.some(a => k.includes(a))
        && cheias.length * 3 >= k.trim().split(" ").filter(w => !VAZIAS.has(w)).length);
      if (!achou) continue;
      const tam = norm(r.nome).length;
      if (!melhor || r.nivel < melhor.r.nivel || (r.nivel === melhor.r.nivel && tam < melhor.tam))
        melhor = { r, tam };
    }
    return melhor && { resposta: melhor.r, corrigido: true, forma: melhor.r.nome.replace(/\s*\(.*?\)/g, "").trim() };
  };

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
    if (!perto.size) return pedaco(n, categoria);
    const min = Math.min(...[...perto.values()].map(p => p.d));
    const melhores = [...perto].filter(([, p]) => p.d === min);
    if (melhores.length > 1) return { ambiguo: true };
    const [[r, p]] = melhores;
    return { resposta: r, corrigido: true, forma: p.forma };
  };

  const api = { norm, verificar, distancia };
  if (typeof module !== "undefined") module.exports = api; else window.Corretor = api;
})();
