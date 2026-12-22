"""Pastas do projeto (sem depender do Blender)."""
import os

SCRIPTS = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(os.path.dirname(SCRIPTS))
ASSETS = os.path.join(RAIZ, 'assets')          # o que o jogo carrega
BLEND = os.path.join(RAIZ, 'blender')          # fontes editáveis
BRUTO = os.path.join(BLEND, '_bruto')          # GLBs sem compactar (fora do git)
