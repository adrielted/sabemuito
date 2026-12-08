"""Leitura de preços do site do Carrefour Mercado (mercado.carrefour.com.br).

Como funciona: o site define a região por um cookie, criado ao enviar o CEP
para /action/set-regionalization. Depois, a página de busca traz os cartões
dos produtos com o preço. Não há API aberta (o Cloudflare bloqueia /api).
"""
import html, os, re, subprocess, tempfile, unicodedata, urllib.parse

UA = ("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/130 Safari/537.36")
BASE = "https://mercado.carrefour.com.br"


def norm(s):
    """Minúsculas, sem acento e sem espaços repetidos (para comparar nomes)."""
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower()
    return re.sub(r"\s+", " ", s).strip()


def _cookie_regiao(cep):
    """Cria (uma vez) o arquivo de cookies com a região do CEP."""
    jar = os.path.join(tempfile.gettempdir(), f"cf_{cep}.jar")
    if not os.path.exists(jar):
        subprocess.run(["curl", "-s", "-m", "20", "-A", UA, "-c", jar, "-b", jar,
                        "-X", "POST", "-H", f"Origin: {BASE}",
                        "--data-urlencode", f"CEP={cep}", "-o", "/dev/null",
                        f"{BASE}/action/set-regionalization"], check=True)
    return jar


def _preco(txt):
    return float(txt.replace(".", "").replace(",", "."))


def buscar(termo, cep):
    """Devolve os cartões da busca: nome, preço do dia, preço cheio, patrocinado."""
    url = f"{BASE}/busca/" + urllib.parse.quote(termo)
    t = subprocess.run(["curl", "-sL", "-m", "25", "-A", UA, "-b", _cookie_regiao(cep), url],
                       capture_output=True, text=True).stdout
    return ler_cartoes(t)


def ler_cartoes(t):
    """Lê os cartões de produto de uma página do site (busca ou seção)."""
    imgs = list(re.finditer(r'<img[^>]*?alt="([^"]{8,})"[^>]*class="w-auto h-auto[^>]*>', t))
    cartoes = []
    for i, m in enumerate(imgs):
        fim = imgs[i + 1].start() if i + 1 < len(imgs) else m.end() + 6000
        bloco = t[m.end():fim]
        texto = re.sub(r"\|+", "|", html.unescape(re.sub(r"<[^>]+>", "|", bloco)))
        precos = re.findall(r"R\$\s?([\d.]+,\d{2})", texto)
        if not precos:
            continue
        desconto = re.search(r"\|-\|\d+\|%", texto)  # selo "-20%" = promoção de/por
        if desconto and len(precos) > 1:
            dia, cheio = _preco(precos[1]), _preco(precos[0])
        else:  # sem promoção (o 2º preço, se houver, é o de atacado: ignorado)
            dia, cheio = _preco(precos[0]), None
        # foto: o endereço vem em tamanho 200; trocamos pelo tamanho pedido em foto_url()
        src = re.search(r'src="(https://[^"]+/arquivos/ids/\d+)-[^/"]+/([^"?]+)', m.group(0))
        # endereço do produto: o link <a href="/produto/..."> que envolve o cartão
        a = t.rfind('<a ', 0, m.start())
        href = re.match(r'<a [^>]*href="(/produto/[^"]+)"', t[a:a + 1500]) if a >= 0 else None
        cartoes.append(dict(nome=html.unescape(m.group(1)), dia=dia, cheio=cheio,
                            patrocinado="Patrocinado" in bloco,
                            foto=f"{src.group(1)}-{{tam}}/{src.group(2)}" if src else None,
                            url=BASE + href.group(1) if href else None))
    return cartoes


def foto_url(cartao, tam="400-400"):
    """Endereço da foto do produto no tamanho pedido (largura-altura em px)."""
    return cartao["foto"].replace("{tam}", tam) if cartao.get("foto") else None
