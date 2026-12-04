// Desenhador próprio de rigs feitos no Rive (ossos + malha com pesos + formas + animações),
// sem o runtime do Rive. Os dados vêm de <nome>-rig.js, gerado por
// 04 - Sistema/rive/exportar_rig.py a partir do scene.rml.
//
// uso:  const r = Rig.criar(canvas, RIGS.tatu, { aoPronto, visivel, folga });  ...  r.parar();
//       As animações "loop" rodam sempre; as "oneShot" só com r.tocar("Pular") (devolve a duração em ms),
//       por cima das outras, com mistura na entrada e na saída como as transições do Rive.
//       folga: { cima, lados } = espaço extra do canvas (fração do quadro) para o boneco esticar sem cortar.
//       Rig.criar(canvas, dados, { tempo: 1.5, dpr: 1, tocando: { Pular: 1.2 } }) desenha um quadro fixo (testes).
// Devolve null se o navegador não tiver WebGL2 (aí fica o PNG parado).
(function () {
  "use strict";

  // ---------- matrizes 2D no formato do Rive e do canvas: [a, b, c, d, e, f] ----------
  // x' = a*x + c*y + e ;  y' = b*x + d*y + f
  const mul = (A, B) => [
    A[0] * B[0] + A[2] * B[1], A[1] * B[0] + A[3] * B[1],
    A[0] * B[2] + A[2] * B[3], A[1] * B[2] + A[3] * B[3],
    A[0] * B[4] + A[2] * B[5] + A[4], A[1] * B[4] + A[3] * B[5] + A[5],
  ];
  const inv = (m) => {
    const det = m[0] * m[3] - m[1] * m[2];
    return [m[3] / det, -m[1] / det, -m[2] / det, m[0] / det,
      (m[2] * m[5] - m[3] * m[4]) / det, (m[1] * m[4] - m[0] * m[5]) / det];
  };
  const ID = [1, 0, 0, 1, 0, 0];
  // transform local de um nó: translada, gira e escala (T * R * S), como no Rive
  const local = (x, y, r, sx, sy) => {
    const c = Math.cos(r), s = Math.sin(r);
    return [c * sx, s * sx, -s * sy, c * sy, x, y];
  };

  // ---------- curvas de easing (cubic-bezier, igual ao CSS) ----------
  const bez = (t, p1, p2) => { const u = 1 - t; return 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t; };
  function ease(e, x) {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let lo = 0, hi = 1, t = x;
    for (let i = 0; i < 24; i++) {           // bissecção: x(t) é crescente
      const fx = bez(t, e[0], e[2]);
      if (Math.abs(fx - x) < 1e-6) break;
      if (fx < x) lo = t; else hi = t;
      t = (lo + hi) / 2;
    }
    return bez(t, e[1], e[3]);
  }

  // valor de uma trilha num quadro (frame), com as regras do Rive:
  // a interpolação de cada trecho é a da chave do INÍCIO; antes da 1ª e depois da última, fica parado
  function valor(ch, fr) {
    if (fr <= ch[0].f) return ch[0].v;
    const ult = ch[ch.length - 1];
    if (fr >= ult.f) return ult.v;
    let i = 0;
    while (ch[i + 1].f <= fr) i++;
    const a = ch[i], b = ch[i + 1];
    if (a.i === "hold") return a.v;
    let p = (fr - a.f) / (b.f - a.f);
    if (a.i === "cubic") p = ease(a.e, p);
    return a.v + (b.v - a.v) * p;
  }

  // ---------- WebGL2: desenha a imagem deformada pela malha ----------
  const VS = `#version 300 es
in vec2 p; in vec2 uv; uniform vec4 vista; out vec2 vuv;
void main() { vuv = uv; gl_Position = vec4(p * vista.xy + vista.zw, 0.0, 1.0); }`;
  const FS = `#version 300 es
precision mediump float; in vec2 vuv; uniform sampler2D tex; out vec4 cor;
void main() { cor = texture(tex, vuv); }`;

  function criarGL() {
    const cv = document.createElement("canvas");
    const gl = cv.getContext("webgl2", { premultipliedAlpha: true, alpha: true, antialias: true });
    if (!gl) return null;
    const sh = (tipo, src) => {
      const s = gl.createShader(tipo); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);   // textura pré-multiplicada
    return { cv, gl, prog, aP: gl.getAttribLocation(prog, "p"), aUV: gl.getAttribLocation(prog, "uv"),
      uVista: gl.getUniformLocation(prog, "vista") };
  }

  function prepararMalha(G, img, el) {
    const gl = G.gl, m = {};
    m.tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, m.tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, el);
    gl.generateMipmap(gl.TEXTURE_2D);                // nitidez quando o tatu fica pequeno
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    m.vao = gl.createVertexArray();
    gl.bindVertexArray(m.vao);
    m.bufP = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, m.bufP);
    gl.bufferData(gl.ARRAY_BUFFER, img.pos.length * 4, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(G.aP);
    gl.vertexAttribPointer(G.aP, 2, gl.FLOAT, false, 0, 0);
    const bufUV = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, bufUV);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(img.uv), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(G.aUV);
    gl.vertexAttribPointer(G.aUV, 2, gl.FLOAT, false, 0, 0);
    const bufI = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bufI);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(img.tri), gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    m.n = img.tri.length;
    m.saida = new Float32Array(img.pos.length);
    // bind de cada tendão: inverse(osso no bind) * skin, fixo
    m.tend = (img.tendoes || []).map((t) => ({ osso: t.osso, base: mul(inv(t.bind), img.skin) }));
    return m;
  }

  // ---------- o rig ----------
  function criar(canvas, D, op) {
    op = op || {};
    let G;
    try { G = criarGL(); } catch (e) { G = null; }
    if (!G) return null;
    const ctx = canvas.getContext("2d");
    const N = D.nos.length;
    const props = D.nos.map((n) => ({ ...n }));
    const mundo = new Array(N), opac = new Float32Array(N);
    const malhas = new Map();
    let vivo = true, t0 = null, carregadas = 0;
    // animações de uma vez tocando: nome -> início (s). A mistura imita as transições da camada "Pulo" do Rive.
    const tocando = new Map(Object.entries(op.tocando || {}));
    const MIX_ENTRA = 0.1, MIX_SAI = 0.15;

    function aplicar(A, fr, mix) {
      for (const tr of A.trilhas) {
        const v = valor(tr.chaves, fr), p = props[tr.no];
        p[tr.prop] = mix >= 1 ? v : p[tr.prop] + (v - p[tr.prop]) * mix;
      }
    }

    function pose(t) {
      D.nos.forEach((n, i) => Object.assign(props[i], n));        // volta ao repouso
      for (const A of D.anims) if (A.loop === "loop") aplicar(A, (t % (A.dur / A.fps)) * A.fps, 1);
      for (const A of D.anims) {                                   // as de uma vez, por cima das de loop
        if (A.loop === "loop" || !tocando.has(A.nome)) continue;
        const durS = A.dur / A.fps, s = t - tocando.get(A.nome);
        if (s < 0) continue;
        if (s >= durS + MIX_SAI) { tocando.delete(A.nome); continue; }
        const mix = s < durS ? Math.min(1, s / MIX_ENTRA) : 1 - (s - durS) / MIX_SAI;
        aplicar(A, Math.min(s, durS) * A.fps, mix);
      }
      for (let i = 0; i < N; i++) {                                // pais sempre vêm antes dos filhos
        const n = props[i], pai = n.pai;
        // osso filho de osso nasce na ponta do pai (x = comprimento do pai, y = 0)
        const ehOsso = n.tipo === "Bone" && pai >= 0 && (D.nos[pai].tipo === "Bone" || D.nos[pai].tipo === "RootBone");
        const x = ehOsso ? props[pai].length : n.x, y = ehOsso ? 0 : n.y;
        const L = local(x, y, n.rotation, n.scaleX, n.scaleY);
        mundo[i] = pai < 0 ? L : mul(mundo[pai], L);
        opac[i] = (pai < 0 ? 1 : opac[pai]) * n.opacity;
      }
    }

    function deformar(img, m) {
      const P = img.pos, out = m.saida;
      const Ms = m.tend.map((tn) => mul(mundo[tn.osso], tn.base));
      if (!Ms.length) {                                            // malha sem ossos: só o transform da imagem
        const W = mundo[img.no];
        for (let v = 0; v < P.length; v += 2) {
          out[v] = W[0] * P[v] + W[2] * P[v + 1] + W[4];
          out[v + 1] = W[1] * P[v] + W[3] * P[v + 1] + W[5];
        }
        return;
      }
      for (let v = 0, k = 0; v < P.length; v += 2, k++) {
        let x = 0, y = 0;
        for (const [idx, w] of img.pesos[k]) {
          const M = idx === 0 ? img.skin : Ms[idx - 1];            // índice 0 = fica onde foi preso
          x += w * (M[0] * P[v] + M[2] * P[v + 1] + M[4]);
          y += w * (M[1] * P[v] + M[3] * P[v + 1] + M[5]);
        }
        out[v] = x; out[v + 1] = y;
      }
    }

    function tracarForma(geo) {
      ctx.beginPath();
      for (const g of geo) {
        if (g.tipo === "elipse") {
          ctx.moveTo(g.w * (0.5 - g.ox) + g.w / 2, g.h * (0.5 - g.oy));
          ctx.ellipse(g.w * (0.5 - g.ox), g.h * (0.5 - g.oy), g.w / 2, g.h / 2, 0, 0, Math.PI * 2);
        } else if (g.tipo === "caminho" && g.v.length) {
          const v = g.v;
          ctx.moveTo(v[0].x, v[0].y);
          for (let j = 1; j < v.length; j++) ctx.bezierCurveTo(v[j - 1].out[0], v[j - 1].out[1], v[j].in[0], v[j].in[1], v[j].x, v[j].y);
          if (g.fechado) {
            const u = v[v.length - 1];
            ctx.bezierCurveTo(u.out[0], u.out[1], v[0].in[0], v[0].in[1], v[0].x, v[0].y);
            ctx.closePath();
          }
        }
      }
    }
    const rgba = (c) => `rgba(${c[0]},${c[1]},${c[2]},${c[3]})`;

    function desenhar(t) {
      const dpr = op.dpr || window.devicePixelRatio || 1;
      const W = Math.max(1, Math.round(canvas.clientWidth * dpr)), H = Math.max(1, Math.round(canvas.clientHeight * dpr));
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
      if (G.cv.width !== W || G.cv.height !== H) { G.cv.width = W; G.cv.height = H; }
      // encaixe "contain" no quadro sem a folga, apoiado na base e centralizado
      const fo = op.folga || { cima: 0, lados: 0 };
      const s = Math.min(W / (1 + 2 * fo.lados) / D.largura, H / (1 + fo.cima) / D.altura);
      const vista = [s, 0, 0, s, (W - D.largura * s) / 2, H - D.altura * s];
      pose(t);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, W, H);
      for (const i of D.desenho) {
        if (opac[i] <= 0.001) continue;
        const n = D.nos[i];
        if (n.tipo === "Image") {
          const img = D.imagens.find((im) => im.no === i), m = malhas.get(i);
          if (!img || !m) continue;
          deformar(img, m);
          const gl = G.gl;
          gl.viewport(0, 0, W, H);
          gl.clearColor(0, 0, 0, 0);
          gl.clear(gl.COLOR_BUFFER_BIT);
          gl.uniform4f(G.uVista, 2 * s / W, -2 * s / H, 2 * vista[4] / W - 1, 1 - 2 * vista[5] / H);
          gl.bindVertexArray(m.vao);
          gl.bindBuffer(gl.ARRAY_BUFFER, m.bufP);
          gl.bufferSubData(gl.ARRAY_BUFFER, 0, m.saida);
          gl.bindTexture(gl.TEXTURE_2D, m.tex);
          gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0);
          gl.bindVertexArray(null);
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          ctx.globalAlpha = opac[i];
          ctx.drawImage(G.cv, 0, 0);
        } else if (n.forma) {
          const M = mul(vista, mundo[i]);
          ctx.setTransform(M[0], M[1], M[2], M[3], M[4], M[5]);
          ctx.globalAlpha = opac[i];
          tracarForma(n.forma.geo);
          for (const p of n.forma.pintura.slice().reverse()) {
            if (p.tipo === "fill") { ctx.fillStyle = rgba(p.cor); ctx.fill(); }
            else { ctx.strokeStyle = rgba(p.cor); ctx.lineWidth = p.w; ctx.lineCap = p.cap; ctx.lineJoin = "round"; ctx.stroke(); }
          }
        }
      }
      ctx.globalAlpha = 1;
    }

    function quadro(ts) {
      if (!vivo) return;
      if (!canvas.isConnected) { vivo = false; return; }          // o canvas saiu da página: para
      requestAnimationFrame(quadro);
      if (document.hidden || (op.visivel && !op.visivel())) return;
      if (t0 === null) t0 = ts;
      desenhar((ts - t0) / 1000);
    }

    // carrega as imagens; desenha quando todas estiverem prontas
    D.imagens.forEach((img) => {
      const el = new Image();
      el.onload = () => {
        malhas.set(img.no, prepararMalha(G, img, el));
        if (++carregadas < D.imagens.length) return;
        desenhar(op.tempo || 0);                                   // 1º quadro já, antes de esconder o PNG
        if (op.tempo === undefined) requestAnimationFrame(quadro);
        if (op.aoPronto) op.aoPronto();
      };
      el.src = img.arquivo;
    });

    // toca uma animação de uma vez (ex.: "Pular") a partir de agora; devolve a duração em ms (0 se não existe)
    function tocar(nome) {
      const A = D.anims.find((a) => a.nome === nome && a.loop !== "loop");
      if (!A) return 0;
      const agora = performance.now();
      if (t0 === null) t0 = agora;
      tocando.set(nome, (agora - t0) / 1000);
      return (A.dur / A.fps) * 1000;
    }

    return { parar() { vivo = false; }, desenhar, tocar };
  }

  window.Rig = { criar };
})();
