"""Mostra os primeiros resultados de uma busca no Carrefour (para escolher produtos).

Uso: python3 procurar.py "nutella 350g" "coca-cola 2l"
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from carrefour import buscar
CEP = "01310-100"

for termo in sys.argv[1:]:
    print(f"\n[{termo}]")
    for c in [c for c in buscar(termo, CEP) if not c["patrocinado"]][:8]:
        cheio = f"(cheio {c['cheio']:.2f})" if c["cheio"] else ""
        print(f"   R$ {c['dia']:>7.2f} {cheio:16} {c['nome']}")
