"""Robô semanal do Adivinhe o Preço: escolhe produtos novos no Carrefour e monta os dias.

Uso (de qualquer pasta):
  python3 semana.py            -> escolhe, mostra e grava no jogo
  python3 semana.py --teste    -> escolhe e mostra, não grava nada
  python3 semana.py --trocar ID -> troca um produto dos próximos dias por outro da mesma subseção

Roda sozinho todo domingo às 5h de Brasília no GitHub Actions
(.github/workflows/precos.yml) e prepara a semana de segunda a domingo.
Se rodar em outro dia, prepara de hoje (se faltar) até o próximo domingo.

Regras (decididas pelo Adriel em 08/12/2026):
- Produtos = os MAIS VENDIDOS de cada subseção do site (sort=orders_desc),
  uma subseção diferente por produto, misturando as seções.
- Fora: marca Carrefour (e as marcas próprias Viver, Garantia de Origem, Sabor & Qualidade), produto vendido por peso ("Aprox."), kits, "Leve X
  Pague Y", patrocinados, sem foto, sem tamanho na embalagem, e produto da
  mesma "família" de outro da semana (ex.: Coca 2 L e Coca 1,5 L).
- Um produto (ou da mesma família) só volta depois de 90 dias.
- Preço congelado na semana: o da coleta, com a data no rodapé. Promoção vale.
- Foto: se existir ANTHROPIC_API_KEY, uma IA confere se a foto bate com o nome
  (marca, tipo, tamanho, quantidade); se não bater, pula para o próximo produto.
- Nunca inventar preço: se não achar produtos suficientes, não grava nada e
  sai com erro (o GitHub manda e-mail); o jogo segue com a regra antiga.
"""
import datetime, html as H, json, os, random, re, subprocess, sys, time, unicodedata, urllib.parse
from zoneinfo import ZoneInfo

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
import carrefour
from carrefour import UA, BASE, _cookie_regiao, _preco, norm

JOGO = os.path.join(AQUI, "..", "..", "preco", "index.html")
FOTOS = os.path.join(AQUI, "..", "..", "preco", "img")
AGENDA = os.path.join(AQUI, "agenda.json")
HIST = os.path.join(AQUI, "historico.json")
COLETAS = os.path.join(AQUI, "coletas")
CEP, LOJA, LOCAL = "01310-100", "Carrefour", "São Paulo, SP"
POR_DIA = 5
VOLTA_DIAS = 90       # um produto só volta depois disso
JANELA_TREINO = 28    # o treino usa os produtos dos últimos N dias já jogados
PAGINAS = 3           # quantas páginas de "mais vendidos" olhar por subseção

# subseção do site -> (seção no jogo, desenho de reserva se a foto faltar)
SUBSECOES = {
    "acougue-e-peixaria/aves": ("Açougue", "tray"),
    "acougue-e-peixaria/carne-suina": ("Açougue", "tray"),
    "acougue-e-peixaria/carnes-bovinas": ("Açougue", "tray"),
    "acougue-e-peixaria/linguica": ("Açougue", "tray"),
    "acougue-e-peixaria/peixes": ("Peixaria", "tray"),
    "acougue-e-peixaria/frutos-do-mar": ("Peixaria", "tray"),
    "bebidas/achocolatado": ("Bebidas", "box"),
    "bebidas/aguas": ("Bebidas", "bottle"),
    "bebidas/bebida-lactea": ("Bebidas", "bottle"),
    "bebidas/bebida-vegetal": ("Bebidas", "box"),
    "bebidas/cafes-e-chas": ("Bebidas", "box"),
    "bebidas/cervejas": ("Bebidas", "can"),
    "bebidas/destilados": ("Bebidas", "bottle"),
    "bebidas/energeticos-e-isotonicos": ("Bebidas", "can"),
    "bebidas/espumantes": ("Bebidas", "bottle"),
    "bebidas/refrigerantes": ("Bebidas", "bottle"),
    "bebidas/sucos-e-refrescos": ("Bebidas", "bottle"),
    "bebidas/vinhos": ("Bebidas", "bottle"),
    "bebe-e-infantil/alimentacao-infantil": ("Bebê", "can"),
    "bebe-e-infantil/mundo-bebe": ("Bebê", "bag"),
    "congelados/aves": ("Congelados", "bag"),
    "congelados/hamburguer": ("Congelados", "box"),
    "congelados/legumes-e-vegetais": ("Congelados", "bag"),
    "congelados/pao-de-queijo": ("Congelados", "bag"),
    "congelados/polpas-e-frutas": ("Congelados", "bag"),
    "congelados/pratos-prontos": ("Congelados", "box"),
    "congelados/sorvetes-e-sobremesas": ("Congelados", "jar"),
    "frios-e-laticinios/frios-e-embutidos": ("Frios", "tray"),
    "frios-e-laticinios/iogurtes": ("Laticínios", "jar"),
    "frios-e-laticinios/manteiga-e-margarina": ("Laticínios", "jar"),
    "frios-e-laticinios/queijos": ("Laticínios", "tray"),
    "frios-e-laticinios/queijos-especiais": ("Laticínios", "tray"),
    "higiene-e-perfumaria/cabelo": ("Higiene", "bottle"),
    "higiene-e-perfumaria/corpo": ("Higiene", "box"),
    "higiene-e-perfumaria/cuidados-pessoais": ("Higiene", "bag"),
    "higiene-e-perfumaria/higiene-bucal": ("Higiene", "box"),
    "higiene-e-perfumaria/rosto": ("Higiene", "jar"),
    "hortifruti/emporio": ("Mercearia", "bag"),
    "hortifruti/ovos": ("Hortifruti", "box"),
    "limpeza-e-lavanderia/limpeza-de-banheiro": ("Limpeza", "bottle"),
    "limpeza-e-lavanderia/limpeza-de-cozinha": ("Limpeza", "bottle"),
    "limpeza-e-lavanderia/limpeza-de-roupas": ("Limpeza", "box"),
    "limpeza-e-lavanderia/limpeza-geral": ("Limpeza", "bottle"),
    "mercearia/acucar-e-adocante": ("Mercearia", "bag"),
    "mercearia/alimentos-basicos": ("Mercearia", "bag"),
    "mercearia/azeite-oleo-e-vinagre": ("Mercearia", "bottle"),
    "mercearia/biscoitos-e-bolachas": ("Doces", "bag"),
    "mercearia/cafes-chas-e-achocolatados": ("Mercearia", "bag"),
    "mercearia/conservas-e-enlatados": ("Mercearia", "can"),
    "mercearia/doces-e-confeitaria": ("Doces", "can"),
    "mercearia/graos-e-sementes": ("Mercearia", "bag"),
    "mercearia/guloseimas": ("Doces", "bag"),
    "mercearia/massas-e-molhos": ("Mercearia", "bag"),
    "mercearia/sopas-e-cremes": ("Mercearia", "bag"),
    "mercearia/temperos-e-condimentos": ("Mercearia", "jar"),
    "padaria-e-matinais/bolos": ("Padaria", "bag"),
    "padaria-e-matinais/cereal-matinal": ("Padaria", "box"),
    "padaria-e-matinais/leites": ("Laticínios", "box"),
    "padaria-e-matinais/mel-geleias-e-pates": ("Padaria", "jar"),
    "padaria-e-matinais/paes-e-torradas": ("Padaria", "bag"),
    "pet-care/alimentos-pet": ("Pet", "bag"),
    "pet-care/acessorios-pet": ("Pet", "bag"),
    "utilidades-domesticas/cozinha": ("Utilidades", "box"),
    "utilidades-domesticas/banheiro-e-lavanderia": ("Utilidades", "box"),
    "casa-construcao-e-ferramentas/eletrica-e-hidraulica": ("Utilidades", "box"),
}

# ---------- filtros ----------
FORA = re.compile(r"carrefour|carrefor\b|\bviver\b|garantia de origem|sabor (e|&) qualidade|\baprox|aproximadamente|\bkit\b|\bpack\b|\bcombo\b|\bleve\b.*\bpague\b"
                  r"|gr[aá]tis|\bsortid|\bc/\s*\d+\s*kits?\b", re.I)
VAZIAS = set("de da do das dos com sem em e para tipo o a os as no na ao à com".split())
EMBALAGENS = {"lata": "lata", "latinha": "lata", "garrafa": "garrafa", "pet": "garrafa", "caixa": "caixa",
              "caixinha": "caixa", "pacote": "pacote", "pote": "pote", "sache": "sachê", "sachê": "sachê",
              "frasco": "frasco", "refil": "refil", "squeeze": "squeeze", "galao": "galão", "galão": "galão",
              "bisnaga": "bisnaga", "tubo": "tubo", "pouch": "pacote", "bandeja": "bandeja", "vidro": "vidro"}
TAM = re.compile(r"(\d+(?:[.,]\d+)?)\s*(kg|g|gr|gramas|mg|ml|l|lt|litros?|un|unid\.?|unidades|rolos|c[aá]psulas|folhas|len[cç]os|m|metros|sach[eê]s)\b", re.I)


def tokens(nome):
    t = re.findall(r"[a-z0-9-]+", norm(nome))
    return {w for w in t if w not in VAZIAS and not re.match(r"^\d", w) and w not in EMBALAGENS
            and w not in {"ml", "g", "kg", "l", "un", "unidades", "refrigerante", "long", "neck"}}


def mesma_familia(a, b):
    ta, tb = tokens(a), tokens(b)
    return bool(ta and tb) and len(ta & tb) / len(ta | tb) >= 0.5


# ---------- nome e embalagem no jogo ----------
MINUSC = set("""açúcar refinado cristal demerara orgânico orgânica integral desnatado desnatada semidesnatado
tradicional original leite condensado creme dental café em pó cápsula cápsulas arroz branco feijão carioca
preto tipo óleo soja azeite extra virgem vinagre álcool sal refinado biscoito recheado chocolate ao leite
maisena água gergelim wafer milho verde conserva extrato tomate atum sólido ralado fatiado fatiada queijo
mussarela muçarela parmesão minas padrão presunto cozido defumado defumada bacon linguiça calabresa
toscana filé peito frango congelado congelada resfriado resfriada sem osso sobrecoxa coxa asa carne moída
suína suíno bovina bovino tilápia salmão bacalhau sardinha camarão iogurte natural morango fermentado
margarina cremosa sal manteiga requeijão light zero lactose bebida láctea vegetal aveia amêndoa
castanha refrigerante cerveja puro malte lager pilsen vinho tinto branco seco suave espumante brut doce
demi-sec suco integral laranja uva néctar energético isotônico vodka whisky cachaça gin rum mineral com gás
sem gás coco sabão pó líquido barra lava-roupas amaciante detergente esponja limpador multiuso
desinfetante água sanitária papel higiênico toalha folha dupla tripla neutro shampoo condicionador
sabonete desodorante aerosol roll-on enxaguante bucal escova creme hidratante protetor solar facial
corporal fralda lenço umedecido umedecidos ração gatos gato cães cão adultos adulto filhotes areia
higiênica macarrão sêmola ovos espaguete parafuso penne molho ketchup maionese mostarda tempero pronto
caldo galinha legumes sopa cebola pão de forma bisnaguinha torrada bolo bolinho cereal matinal flocos
granola mel geleia patê pipoca lentilha grão-de-bico salgadinho batata palha chips amendoim bala chiclete
pirulito sorvete picolé açaí polpa fruta pão queijo hambúrguer nuggets empanado lasanha pizza
fórmula infantil composto lácteo papinha pilha pilhas alcalina lâmpada filtro descartável saco
lixo fósforo acendedor café torrado moído solúvel chá mate erva-doce camomila achocolatado cacau
leite fermentado nata creme culinário ralado tablete refrigerado refrigerada descascado descascada
inteiro inteira dianteiro traseiro frutas vermelhas úmida úmido seco seca glicerina grande pequeno médio
vermelho vermelha amarelo salgado salgada torrada pedaços temperado temperada lavanda limão menta
baunilha tangerina abacaxi manga maracujá goiaba peixe preta clássico clássica premium especial
selvagem crocante cremoso recheio recheada sabor sabores cozida cozidos lombo bisteca costela
picanha alcatra fraldinha patinho acém contrafilé coxão sassami pedaço fatias fatiadas
proteína whey diet adoçante mamão banana maçã nozes damasco higienizada salada couve brócolis
alface rúcula espinafre polpa""".split())


def nome_e_embalagem(site):
    s = H.unescape(site)
    s = re.sub(r"\s+-\s+", " ", s)
    s = re.sub(r"\b(embalagem econ[oô]mica|tamanho fam[ií]lia|oferta( especial)?|garantia de origem)\b", "", s, flags=re.I)
    s = re.sub(r"\b\d+/\d+\b", "", s)  # calibre do camarão (40/55) etc.
    s = re.sub(r"\b(com|c/)\s*(?=\d)", "", s, flags=re.I)  # "com 20 unidades" -> "20 unidades"
    tams = list(TAM.finditer(s))
    unid = ""
    if tams:
        def fmt(m):
            n, u = m.group(1).replace(".", ","), m.group(2).lower()
            u = {"gr": "g", "gramas": "g", "lt": "L", "l": "L", "litro": "L", "litros": "L", "un": "unidades",
                 "unid": "unidades", "unid.": "unidades", "metros": "m"}.get(u, u)
            return n, u
        CONTA = ("unidades", "rolos", "folhas", "cápsulas", "capsulas", "sachês", "saches", "lenços", "lencos")
        n, u = fmt(tams[-1])
        unid = f"{n} {u}"
        if u in CONTA and len(tams) > 1:  # multipack: "90g 6 unidades" -> "6 × 90 g"
            n2, u2 = fmt(tams[-2])
            unid = f"{n} × {n2} {u2}"
        s = TAM.sub("", s)
    emb = ""
    for w in re.findall(r"[\wÀ-ú-]+", s):
        e = EMBALAGENS.get(norm(w))
        if e:
            emb = emb or e
            s = re.sub(rf"\b{re.escape(w)}\b", "", s, count=1)
    if norm(s).startswith("refrigerante ") and len(s) > 30:
        s = s[len("refrigerante "):]
    palavras = s.split()
    out = []
    for i, w in enumerate(palavras):
        marca = i > 0 and palavras[i - 1] in ("Da", "De", "Do", "Das", "Dos")  # "Da Barra", "Do Chef"
        if w.lower() in MINUSC and i > 0 and not marca:
            out.append(w.lower())
        else:
            out.append(w[0].upper() + w[1:] if i == 0 else w)
    nome = re.sub(r"\s+", " ", " ".join(out)).strip(" -,")
    nome = re.sub(r"\buht\b", "UHT", nome, flags=re.I)
    nome = re.sub(r"\b(com|de|em|e)$", "", nome).strip()
    return nome, (f"{emb} {unid}".strip() if unid else "")


# ---------- coleta ----------
def mais_vendidos(sub, pagina):
    url = f"{BASE}/categoria/{sub}?sort=orders_desc&page={pagina}"
    t = subprocess.run(["curl", "-sL", "-m", "25", "-A", UA, "-b", _cookie_regiao(CEP), url],
                       capture_output=True, text=True).stdout
    return carrefour.ler_cartoes(t)


_paginas = {}


def escolher_em(sub, escolhidos, nomes_recentes, vistos_paginas=_paginas, pular=()):
    """O produto mais vendido da subseção que passa em todos os filtros (ou None)."""
    sec, desenho = SUBSECOES[sub]
    for pg in range(PAGINAS):
        if (sub, pg) not in vistos_paginas:
            try:
                vistos_paginas[(sub, pg)] = mais_vendidos(sub, pg)
            except Exception as e:
                print(f"    erro em {sub} p{pg}: {e}", flush=True)
                vistos_paginas[(sub, pg)] = []
            time.sleep(1)
        for c in vistos_paginas[(sub, pg)]:
            if c["patrocinado"] or not c["foto"] or FORA.search(c["nome"]):
                continue
            if norm(c["nome"]) in pular:
                continue
            nome, unid = nome_e_embalagem(c["nome"])
            if not unid or len(nome) < 4:
                continue
            if any(norm(c["nome"]) == norm(e["site"]) or mesma_familia(c["nome"], e["site"]) for e in escolhidos):
                continue
            if any(norm(c["nome"]) == norm(r) or mesma_familia(c["nome"], r) for r in nomes_recentes):
                continue
            foto = carrefour.foto_url(c)
            if not foto_confere(c["nome"], foto):
                print(f"    foto não confere, pulando: {c['nome']}", flush=True)
                continue
            return dict(site=c["nome"], nome=nome, unidade=unid, secao=sec, desenho=desenho, sub=sub,
                        dia=c["dia"], cheio=c["cheio"], url=c["url"], foto=foto)
    return None


# ---------- checagem da foto por IA (liga sozinha quando existe ANTHROPIC_API_KEY) ----------
MODELO_FOTO = os.environ.get("CHECAGEM_MODELO", "claude-opus-5-5")
_aviso_sem_chave = []


def foto_confere(nome_site, foto_url):
    """Pergunta a uma IA se a foto mostra o produto do nome (marca, tipo, tamanho, quantidade).

    Sem chave: não confere (aceita). Erro da API: aceita e avisa, para a semana não travar.
    """
    if not os.environ.get("ANTHROPIC_API_KEY"):
        if not _aviso_sem_chave:
            _aviso_sem_chave.append(1)
            print("    (checagem de foto desligada: falta ANTHROPIC_API_KEY)", flush=True)
        return True
    try:
        import anthropic
        client = anthropic.Anthropic()
        r = client.messages.create(
            model=MODELO_FOTO,
            max_tokens=2000,
            output_config={
                "effort": "low",
                "format": {"type": "json_schema", "schema": {
                    "type": "object",
                    "properties": {"confere": {"type": "boolean"}, "motivo": {"type": "string"}},
                    "required": ["confere", "motivo"], "additionalProperties": False}},
            },
            messages=[{"role": "user", "content": [
                {"type": "image", "source": {"type": "url", "url": foto_url}},
                {"type": "text", "text":
                    "Esta é a foto de um produto de supermercado num jogo de adivinhar o preço. "
                    f"Nome do produto no site: \"{nome_site}\".\n"
                    "A foto mostra exatamente este produto? Confira marca, tipo, sabor/variante e, "
                    "quando a embalagem mostrar, o tamanho e a quantidade (ex.: pacote com 4 pilhas "
                    "versus foto de pacote com 10). Diferenças pequenas de rótulo ou versão nova da "
                    "embalagem contam como confere. Responda em português, motivo curto."},
            ]}],
        )
        if r.stop_reason != "end_turn":
            print(f"    checagem sem resposta ({r.stop_reason}): aceitando {nome_site}", flush=True)
            return True
        texto = next(b.text for b in r.content if b.type == "text")
        res = json.loads(texto)
        if not res["confere"]:
            print(f"    IA: {res['motivo']}", flush=True)
        return bool(res["confere"])
    except Exception as e:
        print(f"    erro na checagem da foto ({type(e).__name__}): aceitando {nome_site}", flush=True)
        if os.environ.get("GITHUB_ACTIONS"):
            print(f"::warning title=Checagem de foto::{type(e).__name__}: {e}"[:300], flush=True)
        return True


def trocar(pid):
    """Troca o produto pid nos dias que ainda não chegaram por outro da mesma subseção."""
    hoje = hoje_br()
    agenda = json.load(open(AGENDA, encoding="utf-8"))
    hist = json.load(open(HIST, encoding="utf-8"))
    n_hoje = max(1, (hoje - datetime.date.fromisoformat(agenda["inicio"])).days + 1)
    dias = [k for k, v in agenda["dias"].items() if int(k) > n_hoje and pid in v]
    if not dias:
        sys.exit(f"O produto {pid} não está em nenhum dia que ainda vai chegar.")
    velho = hist["produtos"][str(pid)]
    recentes = {i for k, v in agenda["dias"].items() if int(k) > n_hoje - VOLTA_DIAS for i in v}
    nomes_recentes = [hist["produtos"][str(i)]["site"] for i in recentes
                      if str(i) in hist["produtos"] and i != pid]
    subs = [velho["sub"]] if velho.get("sub") in SUBSECOES else []
    subs += [s for s, (sec, _) in SUBSECOES.items() if sec == velho["secao"] and s not in subs]
    novo = None
    for sub in subs:
        novo = escolher_em(sub, [], nomes_recentes, pular={norm(velho["site"])})
        if novo:
            break
    if not novo:
        sys.exit("Não achei substituto.")
    nid = {norm(v["site"]): int(k) for k, v in hist["produtos"].items()}.get(norm(novo["site"]))
    if nid is None:
        nid = hist["proximo_id"]
        hist["proximo_id"] += 1
    hist["produtos"][str(nid)] = {**novo, "data": hoje.strftime("%d/%m/%Y")}
    subprocess.run(["curl", "-s", "-m", "30", "-o", os.path.join(FOTOS, f"{nid}.jpg"), novo["foto"]], check=False)
    for k in dias:
        agenda["dias"][k] = [nid if i == pid else i for i in agenda["dias"][k]]
    json.dump(agenda, open(AGENDA, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    json.dump(hist, open(HIST, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"Dia(s) {', '.join(dias)}: {velho['nome']} -> {novo['nome']} ({novo['unidade']}, R$ {novo['dia']:.2f})")
    gravar_jogo(agenda, hist, n_hoje)


def hoje_br():
    return datetime.datetime.now(ZoneInfo("America/Sao_Paulo")).date()


def main():
    teste = "--teste" in sys.argv
    hoje = hoje_br()
    agenda = json.load(open(AGENDA, encoding="utf-8"))
    hist = json.load(open(HIST, encoding="utf-8"))
    inicio = datetime.date.fromisoformat(agenda["inicio"])
    n_hoje = max(1, (hoje - inicio).days + 1)
    ate_domingo = (6 - hoje.weekday()) % 7 or 7
    dias_faltando = [n for n in range(n_hoje, n_hoje + ate_domingo + 1) if str(n) not in agenda["dias"]]
    if not dias_faltando:
        print("A agenda já cobre até o próximo domingo. Nada a fazer.")
        return
    precisa = POR_DIA * len(dias_faltando)
    print(f"Hoje é o dia {n_hoje} ({hoje:%d/%m}). Montando os dias {dias_faltando[0]} a {dias_faltando[-1]}: "
          f"{precisa} produtos.", flush=True)

    # o que saiu nos últimos 90 dias não pode voltar (nem da mesma família)
    recentes = {i for k, v in agenda["dias"].items() if int(k) > n_hoje - VOLTA_DIAS for i in v}
    nomes_recentes = [hist["produtos"][str(i)]["site"] for i in recentes if str(i) in hist["produtos"]]
    ult_sub = hist.get("subsecoes", {})  # subseção -> último dia usado

    rnd = random.Random(n_hoje)
    por_secao = {}
    for sub, (sec, _) in SUBSECOES.items():
        por_secao.setdefault(sec, []).append(sub)
    for sec in por_secao:  # subseção usada há mais tempo primeiro
        por_secao[sec].sort(key=lambda s: (ult_sub.get(s, 0), rnd.random()))
    secoes = list(por_secao)
    rnd.shuffle(secoes)

    escolhidos, vistos_paginas = [], {}

    def tentar(sub):
        return escolher_em(sub, escolhidos, nomes_recentes, vistos_paginas)

    # rodadas: uma subseção de cada seção por vez, até completar
    filas = {sec: list(subs) for sec, subs in por_secao.items()}
    while len(escolhidos) < precisa and any(filas.values()):
        for sec in secoes:
            if len(escolhidos) >= precisa or not filas[sec]:
                continue
            sub = filas[sec].pop(0)
            p = tentar(sub)
            if p:
                escolhidos.append(p)
                promo = f"  (de {p['cheio']:.2f})" if p["cheio"] else ""
                print(f"  {len(escolhidos):>2}. {p['nome'][:48]:48} {p['unidade'][:16]:16} R$ {p['dia']:>7.2f}{promo}"
                      f"   [{sub}]", flush=True)

    if len(escolhidos) < precisa:
        sys.exit(f"ERRO: só achei {len(escolhidos)} de {precisa} produtos. O site do Carrefour deve ter mudado. "
                 "Nada foi gravado.")

    # dias: blocos de 5 seguidos, que vêm de seções diferentes (rodadas acima)
    novos_dias = {n: escolhidos[i * POR_DIA:(i + 1) * POR_DIA] for i, n in enumerate(dias_faltando)}
    print()
    for n, ps in novos_dias.items():
        d = inicio + datetime.timedelta(days=n - 1)
        print(f"Dia {n} ({d:%a %d/%m}): " + " · ".join(p["nome"] for p in ps))
    if teste:
        print("\n(--teste: nada foi gravado)")
        return

    # grava: ids novos (ou o mesmo id se o produto já esteve no jogo), fotos, agenda, histórico
    por_site = {norm(v["site"]): int(k) for k, v in hist["produtos"].items()}
    data_br = hoje.strftime("%d/%m/%Y")
    os.makedirs(FOTOS, exist_ok=True)
    for n, ps in novos_dias.items():
        ids = []
        for p in ps:
            pid = por_site.get(norm(p["site"]))
            if pid is None:
                pid = hist["proximo_id"]
                hist["proximo_id"] += 1
            hist["produtos"][str(pid)] = {**p, "data": data_br}
            arq = os.path.join(FOTOS, f"{pid}.jpg")
            subprocess.run(["curl", "-s", "-m", "30", "-o", arq, p["foto"]], check=False)
            ids.append(pid)
            hist.setdefault("subsecoes", {})[p["sub"]] = n
        agenda["dias"][str(n)] = ids
    json.dump(agenda, open(AGENDA, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    json.dump(hist, open(HIST, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    os.makedirs(COLETAS, exist_ok=True)
    json.dump(dict(data=hoje.isoformat(), cep=CEP, dias={str(n): ps for n, ps in novos_dias.items()}),
              open(os.path.join(COLETAS, f"{hoje.isoformat()}-semana.json"), "w", encoding="utf-8"),
              ensure_ascii=False, indent=1)
    gravar_jogo(agenda, hist, n_hoje)
    if os.environ.get("GITHUB_ACTIONS"):
        print(f"::notice title=Semana montada::Dias {dias_faltando[0]} a {dias_faltando[-1]}, {precisa} produtos novos.")


def gravar_jogo(agenda, hist, n_hoje):
    """Reescreve o bloco PRODUTOS do jogo: produtos dos últimos 28 dias e dos próximos."""
    def js(s): return json.dumps(s, ensure_ascii=False)
    dias = {k: v for k, v in agenda["dias"].items() if int(k) >= n_hoje - JANELA_TREINO}
    ids = sorted({i for v in dias.values() for i in v if str(i) in hist["produtos"]})
    linhas = []
    for i in ids:
        a = hist["produtos"][str(i)]
        linhas.append(f"[{i},{js(a['nome'])},{js(a['unidade'])},{js(a['secao'])},{js(a['desenho'])},"
                      f"{a['dia']},{a['cheio'] if a['cheio'] else 'null'},{js(a['data'])}]")
    bloco = ("// PRODUTOS:INICIO (gerado por ferramentas/precos/semana.py, não editar à mão)\n"
             f"const FONTE={{loja:{js(LOJA)},local:{js(LOCAL)}}};\n"
             "// [id, nome, embalagem, seção, desenho, preço, preço cheio (se em promoção), data da coleta]\n"
             "const P=[\n" + ",\n".join(linhas) + "];\n"
             "// desafio de cada dia (nº do dia: ids), de ferramentas/precos/agenda.json\n"
             f"const AGENDA={json.dumps(dias, separators=(',', ':'))};\n// PRODUTOS:FIM")
    t = open(JOGO, encoding="utf-8").read()
    novo, n = re.subn(r"// PRODUTOS:INICIO.*?// PRODUTOS:FIM", lambda m: bloco, t, flags=re.S)
    if n != 1:
        sys.exit("Não achei os marcadores PRODUTOS:INICIO/FIM no index.html.")
    open(JOGO, "w", encoding="utf-8").write(novo)
    # fotos de produtos que saíram da janela: apaga (ficam no histórico do git)
    for f in os.listdir(FOTOS):
        m = re.fullmatch(r"(\d+)\.jpg", f)
        if m and int(m.group(1)) not in ids:
            os.remove(os.path.join(FOTOS, f))
    print(f"Jogo atualizado: {len(ids)} produtos, dias {min(map(int, dias))} a {max(map(int, dias))}.")


if __name__ == "__main__":
    if "--trocar" in sys.argv:  # ex.: python3 semana.py --trocar 106
        trocar(int(sys.argv[sys.argv.index("--trocar") + 1]))
    elif "--so-jogo" in sys.argv:  # só regrava o bloco do jogo (sem consultar o site)
        a = json.load(open(AGENDA, encoding="utf-8"))
        n = max(1, (hoje_br() - datetime.date.fromisoformat(a["inicio"])).days + 1)
        gravar_jogo(a, json.load(open(HIST, encoding="utf-8")), n)
    else:
        main()
