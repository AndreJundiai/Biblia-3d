"""Compacta os GLB: de blender/_bruto/ (saída do Blender) para assets/ (o que o jogo carrega).

    python blender/scripts/optimize_models.py [personagem ...]

Usa o gltfpack (meshopt): `npm install -g gltfpack`, ou GLTFPACK=/caminho/cli.js. Sem ele, copia o GLB sem compactar e avisa.
"""
import os
import shutil
import subprocess
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from caminhos import ASSETS, BRUTO  # noqa: E402


def programa():
    g = os.environ.get('GLTFPACK')
    if g:
        return ['node', g] if g.endswith('.js') else [g]
    g = shutil.which('gltfpack')
    return [g] if g else None


def otimiza(rel, gp):
    a, b = os.path.join(BRUTO, rel), os.path.join(ASSETS, rel)
    os.makedirs(os.path.dirname(b), exist_ok=True)
    if gp:
        # -kn/-ke/-km: nomes, extras e materiais ficam · -kv -vtf -vpf: os shaders do jogo leem UV2 e posição em metros
        op = ['-cc', '-kn', '-ke', '-km', '-kv', '-vtf', '-vpf'] + (['-af', '20', '-ac'] if rel.startswith('animations') else [])
        r = subprocess.run(gp + ['-i', a, '-o', b] + op, capture_output=True, text=True)
        if r.returncode:
            raise RuntimeError(f'gltfpack falhou em {rel}: {r.stderr or r.stdout}')
    else:
        shutil.copyfile(a, b)
    print(f'  {rel}: {os.path.getsize(a) // 1024} KB -> {os.path.getsize(b) // 1024} KB')


def tudo(so=()):
    gp = programa()
    if not gp:
        print('AVISO: gltfpack não encontrado; GLBs copiados sem compactar (npm install -g gltfpack)')
    n = 0
    for d, _, fs in os.walk(BRUTO):
        for f in sorted(fs):
            if f.endswith('.glb') and (not so or os.path.splitext(f)[0] in so):
                otimiza(os.path.relpath(os.path.join(d, f), BRUTO), gp)
                n += 1
    if not n:
        raise RuntimeError(f'nada em {BRUTO}: rode antes generate_*.py')


if __name__ == '__main__':
    a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
    try:
        tudo(a)
    except RuntimeError as e:
        sys.exit(f'ERRO: {e}')
