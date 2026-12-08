"""Atualiza os preços do jogo com o site do Carrefour e monta a agenda dos dias.

Uso (de qualquer pasta):
  python3 atualizar.py           -> consulta, mostra o resultado e grava no jogo
  python3 atualizar.py --teste   -> só consulta e mostra, não grava nada

Roda sozinho todo dia no GitHub Actions (.github/workflows/precos.yml).

Lê produtos.json, procura cada produto pelo nome exato no site (CEP de
produtos.json), salva a coleta em coletas/AAAA-MM-DD.json, atualiza agenda.json
e reescreve o bloco de produtos do index.html (entre // PRODUTOS:INICIO e
// PRODUTOS:FIM).

Regras (decididas em 08/12/2026):
- Nunca inventar preço. Produto que não foi encontrado sai do jogo (do desafio
  do dia e do treino) até voltar ao site ou ser trocado em produtos.json.
- Se faltar mais de 30% dos produtos, o site do Carrefour provavelmente mudou:
  não grava nada e sai com erro (o GitHub manda e-mail).
- Produto que sumiu hoje e não faltava na coleta anterior: grava normalmente,
  mas sai com erro no fim, para o aviso chegar por e-mail.
- Agenda: 5 produtos por dia, sem repetir nenhum até todos terem saído
  (quem saiu há mais tempo volta primeiro; produto novo entra na frente).
  Dias passados nunca mudam; os próximos 7 só mudam se um produto deles sumir.
"""
import datetime, glob, json, os, random, re, subprocess, sys, time
from zoneinfo import ZoneInfo

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
from carrefour import buscar, foto_url, norm

JOGO = os.path.join(AQUI, "..", "..", "preco", "index.html")
FOTOS = os.path.join(AQUI, "..", "..", "preco", "img")  # img/<id>.jpg, ao lado do index.html
AGENDA = os.path.join(AQUI, "agenda.json")
COLETAS = os.path.join(AQUI, "coletas")
LIMITE_FALTANDO = 0.30
DIAS_A_FRENTE = 7
POR_DIA = 5


def coletar(cfg):
    achados, faltando = [], []
    for p in cfg["produtos"]:
        hit = None
        # 1º pelo nome exato; se não aparecer, pelo termo "busca" ou pelo nome do jogo
        for termo in (p["site"], p.get("busca", p["nome"])):
            try:
                cartoes = buscar(termo, cfg["cep"])
            except Exception as e:  # rede instável: conta como não encontrado
                print(f"    erro na busca de {termo!r}: {e}", flush=True)
                cartoes = []
            hit = next((c for c in cartoes if norm(c["nome"]) == norm(p["site"])), None)
            if hit:
                break
        if hit:
            achados.append({**p, "dia": hit["dia"], "cheio": hit["cheio"],
                            "url": hit["url"], "foto": foto_url(hit)})
            promo = f"  (cheio {hit['cheio']:.2f})" if hit["cheio"] else ""
            print(f"{p['id']:>3} {p['nome'][:45]:45} R$ {hit['dia']:>7.2f}{promo}", flush=True)
        else:
            faltando.append(p)
            print(f"{p['id']:>3} {p['nome'][:45]:45} NÃO ENCONTRADO", flush=True)
        time.sleep(1)
    return achados, faltando


def faltavam_antes(hoje):
    """Ids que faltavam na coleta anterior a hoje (coletas antigas não guardavam isso)."""
    antes = sorted(f for f in glob.glob(os.path.join(COLETAS, "*.json"))
                   if os.path.basename(f) < f"{hoje.isoformat()}.json")
    if not antes:
        return set()
    return {p["id"] for p in json.load(open(antes[-1], encoding="utf-8")).get("faltando", [])}


def montar_agenda(agenda, disponiveis, n_hoje):
    """Mantém os dias passados, confere os próximos e preenche até n_hoje + DIAS_A_FRENTE."""
    dias = {int(k): v for k, v in agenda["dias"].items()}
    disp = set(disponiveis)
    ultimo = {i: 0 for i in disp}  # último dia em que cada produto saiu (0 = nunca)
    for n in sorted(d for d in dias if d < n_hoje):
        for i in dias[n]:
            if i in ultimo:
                ultimo[i] = n
    na_janela = set()  # já escalados de hoje em diante (não podem repetir)
    for n in range(n_hoje, n_hoje + DIAS_A_FRENTE + 1):
        # mantém o que já estava marcado e continua no site; só completa as vagas
        itens = [i for i in dias.get(n, []) if i in disp and i not in na_janela]
        if len(itens) < POR_DIA:
            r = random.Random(n * 7919)
            livres = sorted((i for i in disp if i not in na_janela and i not in itens),
                            key=lambda i: (ultimo[i], r.random()))
            if len(livres) < POR_DIA - len(itens):  # lista pequena demais: aceita repetir
                livres += sorted((i for i in disp if i not in itens and i not in livres),
                                 key=lambda i: (ultimo[i], r.random()))
            novos = livres[:POR_DIA - len(itens)]
            r.shuffle(novos)
            itens = itens + novos
        dias[n] = itens
        for i in itens:
            ultimo[i] = n
            na_janela.add(i)
    agenda["dias"] = {str(k): dias[k] for k in sorted(dias)}
    return agenda


def gravar_jogo(cfg, achados, agenda, n_hoje, hoje):
    def js(s): return json.dumps(s, ensure_ascii=False)
    linhas = [f"[{a['id']},{js(a['nome'])},{js(a['unidade'])},{js(a['secao'])},{js(a['desenho'])},"
              f"{a['dia']},{a['cheio'] if a['cheio'] else 'null'}]" for a in achados]
    # no jogo vão só ontem, hoje e os próximos dias (fuso de quem joga pode estar um dia antes)
    prox = {k: v for k, v in agenda["dias"].items() if int(k) >= n_hoje - 1}
    bloco = ("// PRODUTOS:INICIO (gerado por ferramentas/precos/atualizar.py, não editar à mão)\n"
             f"const FONTE={{loja:{js(cfg['fonte'])},local:{js(cfg['local'])},data:{js(hoje.strftime('%d/%m/%Y'))}}};\n"
             "// [id, nome, embalagem, seção, desenho, preço do dia, preço cheio (se em promoção)]\n"
             "const P=[\n" + ",\n".join(linhas) + "];\n"
             "// desafio de cada dia (nº do dia: ids), montado por ferramentas/precos/agenda.json\n"
             f"const AGENDA={json.dumps(prox, separators=(',', ':'))};\n// PRODUTOS:FIM")
    html = open(JOGO, encoding="utf-8").read()
    novo, n = re.subn(r"// PRODUTOS:INICIO.*?// PRODUTOS:FIM", lambda m: bloco, html, flags=re.S)
    if n != 1:
        sys.exit("Não achei os marcadores PRODUTOS:INICIO/FIM no index.html.")
    open(JOGO, "w", encoding="utf-8").write(novo)


def avisar(nivel, msg):
    """No GitHub Actions, vira aviso no resumo da execução (error/warning/notice)."""
    if os.environ.get("GITHUB_ACTIONS"):
        print(f"::{nivel} title=Preços::{msg}", flush=True)


def main():
    teste = "--teste" in sys.argv
    cfg = json.load(open(os.path.join(AQUI, "produtos.json"), encoding="utf-8"))
    hoje = datetime.datetime.now(ZoneInfo("America/Sao_Paulo")).date()
    achados, faltando = coletar(cfg)
    total = len(cfg["produtos"])

    print(f"\n{len(achados)} encontrados, {len(faltando)} faltando, "
          f"{sum(1 for a in achados if a['cheio'])} em promoção.")
    if len(faltando) > LIMITE_FALTANDO * total or len(achados) < POR_DIA:
        avisar("error", f"Faltam {len(faltando)} de {total}: site mudou ou bloqueou. Nada gravado.")
        sys.exit(f"ERRO: faltam {len(faltando)} de {total} produtos. O site do Carrefour deve ter "
                 "mudado (ou bloqueou a consulta). Nada foi gravado: o jogo segue com os preços anteriores.")
    if teste:
        return

    # fotos: baixa a de quem ainda não tem (para trocar uma foto, apague img/<id>.jpg)
    os.makedirs(FOTOS, exist_ok=True)
    for x in achados:
        arq = os.path.join(FOTOS, f"{x['id']}.jpg")
        if x["foto"] and not os.path.exists(arq):
            subprocess.run(["curl", "-s", "-m", "30", "-o", arq, x["foto"]], check=False)
    sem_foto = [x["nome"] for x in achados if not os.path.exists(os.path.join(FOTOS, f"{x['id']}.jpg"))]
    if sem_foto:
        print("Sem foto (o jogo usa o desenho):", ", ".join(sem_foto))

    novos_faltando = [p for p in faltando if p["id"] not in faltavam_antes(hoje)]
    os.makedirs(COLETAS, exist_ok=True)
    json.dump(dict(data=hoje.isoformat(), cep=cfg["cep"], produtos=achados,
                   faltando=[{"id": p["id"], "nome": p["nome"], "site": p["site"]} for p in faltando]),
              open(os.path.join(COLETAS, f"{hoje.isoformat()}.json"), "w", encoding="utf-8"),
              ensure_ascii=False, indent=1)

    agenda = json.load(open(AGENDA, encoding="utf-8"))
    inicio = datetime.date.fromisoformat(agenda["inicio"])
    n_hoje = max(1, (hoje - inicio).days + 1)
    agenda = montar_agenda(agenda, [a["id"] for a in achados], n_hoje)
    json.dump(agenda, open(AGENDA, "w", encoding="utf-8"), ensure_ascii=False, indent=1)

    gravar_jogo(cfg, achados, agenda, n_hoje, hoje)
    print(f"Jogo atualizado (dia {n_hoje}): {os.path.normpath(JOGO)}")
    print(f"Hoje: {agenda['dias'][str(n_hoje)]}")

    avisar("notice", f"Dia {n_hoje}: {len(achados)} de {total} produtos, {len(faltando)} fora do jogo.")
    if novos_faltando:
        avisar("warning", "Sumiram hoje: " + "; ".join(f"{p['id']} {p['nome']}" for p in novos_faltando))
        sys.exit("AVISO: sumiram do site hoje (já saíram do jogo; troque em produtos.json com "
                 "procurar.py): " + "; ".join(f"{p['id']} {p['nome']}" for p in novos_faltando))


if __name__ == "__main__":
    main()
