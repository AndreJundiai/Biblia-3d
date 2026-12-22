"""Traz as animações do Mixamo que você baixou para o jogo.

    1. Baixe os FBX (lista em docs/mixamo.md) e ponha em blender/mixamo_fbx/
    2. python blender/scripts/import_mixamo.py        (ou --lista para ver o que falta)

Saída: assets/animations/mixamo.glb + mixamo.json. O jogo usa estes clipes no lugar dos próprios de mesmo nome. Os FBX
originais ficam fora do git (.gitignore): a licença do Mixamo permite usar no jogo, mas não repassar os arquivos brutos.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import comum as C  # noqa: E402
from generate_animations import Clipes, grava  # noqa: E402
from retarget_animations import retarget  # noqa: E402

PASTA = os.path.join(C.BLEND, 'mixamo_fbx')
# clipe do jogo -> (nome no Mixamo, repete?)
CLIPES = {
    'idle': ('Breathing Idle', 1), 'idle_hip': ('Standing Idle', 1), 'look': ('Looking Around', 1), 'talk': ('Talking', 1), 'talk2': ('Standing Arguing', 1),
    'walk': ('Walking', 1), 'walk_old': ('Old Man Walk', 1), 'walk_woman': ('Female Walk', 1), 'walk_back': ('Walking Backwards', 1), 'run': ('Running', 1), 'sprint': ('Sprint', 1),
    'turn_left': ('Left Turn', 0), 'turn_right': ('Right Turn', 0), 'jump': ('Jumping Up', 0), 'fall': ('Falling Idle', 1), 'land': ('Falling To Landing', 0),
    'sit': ('Sitting Idle', 1), 'sit_down': ('Stand To Sit', 0), 'pray': ('Kneeling Idle', 1), 'kneel_down': ('Standing To Kneel', 0), 'read': ('Reading', 1),
    'hit': ('Hit Reaction', 0), 'startle': ('Reacting', 0), 'flee': ('Scared Run', 1), 'knockdown': ('Falling Back Death', 0), 'getup': ('Getting Up', 0),
    'strike': ('Standing Melee Attack Downward', 0), 'crouch_walk': ('Crouched Walking', 1), 'wave': ('Waving', 0), 'point': ('Pointing', 0), 'praise': ('Cheering', 1), 'work': ('Gathering Objects', 1),
}


def arquivo(clipe, nome):
    if not os.path.isdir(PASTA):
        return None
    fs = {os.path.splitext(f)[0].lower().replace('_', ' ').replace('-', ' '): f for f in os.listdir(PASTA) if f.lower().endswith('.fbx')}
    f = fs.get(clipe.replace('_', ' ')) or fs.get(nome.lower())
    return f and os.path.join(PASTA, f)


def principal():
    achados = {k: arquivo(k, n) for k, (n, _) in CLIPES.items()}
    if '--lista' in C.args():
        for k, (n, _) in CLIPES.items():
            print(f"{'ok   ' if achados[k] else 'falta'}  {n + '.fbx':44} -> {k}")
        return 0
    achados = {k: f for k, f in achados.items() if f}
    if not achados:
        raise SystemExit(f'nenhum FBX conhecido em {PASTA}. Rode com --lista e veja docs/mixamo.md. O jogo segue com os clipes próprios.')
    cl, ruins = Clipes(), []
    for k, f in achados.items():
        try:
            C.limpa()
            q, meta = retarget(f)
            cl.lista.append((k, q))
            cl.meta[k] = dict(meta, ciclo=bool(CLIPES[k][1]))
            print(f'{k}: {len(q)} quadros, {meta}')
        except Exception as e:  # um arquivo ruim não derruba os outros
            ruins.append(f'{k}: {e}')
    if cl.lista:
        grava(cl, saida=os.path.join(C.ASSETS, 'animations', 'mixamo.glb'))
        import optimize_models
        optimize_models.tudo(['mixamo'])
        with open(os.path.join(C.ASSETS, 'animations', 'indice.json'), 'w') as f:  # avisa o jogo
            f.write('{"mixamo": true}\n')
    if ruins:
        print('NÃO IMPORTADOS:\n  ' + '\n  '.join(ruins))
        return 1


if __name__ == '__main__':
    C.executa(principal)
