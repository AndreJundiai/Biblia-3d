"""Refaz todos os modelos do jogo de ponta a ponta: gera no Blender, compacta e valida.

    blender --background --python blender/scripts/build_assets.py                      tudo
    blender --background --python blender/scripts/build_assets.py -- veiculos cenario  só algumas etapas
    ... -- --blend        grava também os .blend editáveis

Etapas: texturas, personagens, animacoes, veiculos, cenario, mixamo, otimizar, validar. Cada uma roda num processo próprio; as que
dependem de algo que falta (dados do MakeHuman, FBX do Mixamo) são puladas com aviso, e o que já está em assets/ continua valendo.
"""
import os
import subprocess
import sys
import time

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
from caminhos import BLEND  # noqa: E402

ETAPAS = {
    'texturas': ['generate_textures.py'], 'personagens': ['generate_characters.py'], 'animacoes': ['generate_animations.py'],
    'veiculos': ['generate_vehicles.py'], 'cenario': ['generate_urban_props.py', 'generate_buildings.py'],
    'mixamo': ['import_mixamo.py'], 'otimizar': ['optimize_models.py'], 'validar': ['validate_assets.py'],
}
COM_BLEND = {'generate_characters.py', 'generate_vehicles.py', 'generate_urban_props.py', 'generate_buildings.py'}


def comando(script, extra):
    """O mesmo programa que nos roda: o Blender (com -- args) ou um Python com o módulo bpy."""
    p = os.path.join(AQUI, script)
    try:
        import bpy
        exe = bpy.app.binary_path
    except ImportError:
        exe = ''
    if exe and 'blender' in os.path.basename(exe).lower():
        return [exe, '--background', '--factory-startup', '--python-exit-code', '1', '--python', p, '--'] + extra
    return [sys.executable, p] + extra


def falta(etapa):
    if etapa == 'personagens':
        dados = os.environ.get('MPFB_DADOS', os.path.expanduser('~/mpfb2/src/mpfb/data'))
        if not os.path.isdir(dados):
            return 'defina MPFB_DADOS com a pasta de dados do MakeHuman (docs/blender.md)'
    if etapa == 'mixamo':
        d = os.path.join(BLEND, 'mixamo_fbx')
        if not os.path.isdir(d) or not any(f.lower().endswith('.fbx') for f in os.listdir(d)):
            return 'nenhum FBX em blender/mixamo_fbx/ (docs/mixamo.md)'
    return None


def principal():
    a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else ([] if 'blender' in os.path.basename(sys.argv[0]).lower() else sys.argv[1:])
    blend, a = '--blend' in a, [x for x in a if x != '--blend']
    ruim = [x for x in a if x not in ETAPAS]
    if ruim:
        print(f'ERRO: etapa desconhecida {ruim}; há {list(ETAPAS)}', file=sys.stderr)
        return 1
    etapas = [e for e in ETAPAS if not a or e in a or e in ('otimizar', 'validar')]
    falhas = []
    for e in etapas:
        m = falta(e)
        if m:
            print(f'[{e}] pulada: {m}', flush=True)
            if e in a:
                falhas.append(e)
            continue
        if e == 'otimizar' and falhas:
            print('[otimizar] pulada: houve falha antes; assets/ fica como estava', flush=True)
            continue
        for s in ETAPAS[e]:
            t = time.time()
            r = subprocess.run(comando(s, ['--blend'] if blend and s in COM_BLEND else []))
            print(f'[{e}] {s}: {"ok" if r.returncode == 0 else "FALHOU"} em {time.time() - t:.0f} s', flush=True)
            if r.returncode:
                falhas.append(e)
                break
    print('FALHARAM: ' + ', '.join(falhas) if falhas else 'tudo pronto', flush=True)
    return 1 if falhas else 0


if __name__ == '__main__':
    r = principal()
    sys.stdout.flush()
    if r:
        os._exit(r)
