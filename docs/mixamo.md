# Mixamo

O jogo já tem 43 animações próprias e **não depende** do Mixamo. Se quiser as de captura de movimento, o caminho está pronto: o Mixamo
exige entrar com uma conta Adobe, então só você pode baixar os arquivos.

## O que baixar

Em mixamo.com, procure pelo nome, escolha um boneco padrão (X Bot ou Y Bot) e baixe com:
**Format:** FBX Binary · **Skin:** With Skin · **Frames per second:** 30 · **Keyframe Reduction:** none.
Onde houver a opção **In Place**, tanto faz: o deslocamento é retirado aqui e a velocidade do passo é medida pelos pés.

Salve em `blender/mixamo_fbx/` com o nome do Mixamo **ou** com o nome do clipe (`walk.fbx`). Pode baixar só alguns.
Os nomes do catálogo mudam de vez em quando; se não achar um, pegue um parecido e salve com o nome do clipe.

| Clipe no jogo | Procure no Mixamo |
|---|---|
| `idle` | Breathing Idle |
| `idle_hip` | Standing Idle |
| `look` | Looking Around |
| `talk` | Talking |
| `talk2` | Standing Arguing |
| `walk` | Walking |
| `walk_old` | Old Man Walk |
| `walk_woman` | Female Walk |
| `walk_back` | Walking Backwards |
| `run` | Running |
| `sprint` | Sprint |
| `turn_left` | Left Turn |
| `turn_right` | Right Turn |
| `jump` | Jumping Up |
| `fall` | Falling Idle |
| `land` | Falling To Landing |
| `sit` | Sitting Idle |
| `sit_down` | Stand To Sit |
| `pray` | Kneeling Idle |
| `kneel_down` | Standing To Kneel |
| `read` | Reading |
| `hit` | Hit Reaction |
| `startle` | Reacting |
| `flee` | Scared Run |
| `knockdown` | Falling Back Death |
| `getup` | Getting Up |
| `strike` | Standing Melee Attack Downward |
| `crouch_walk` | Crouched Walking |
| `wave` | Waving |
| `point` | Pointing |
| `praise` | Cheering |
| `work` | Gathering Objects |

## Importar

```bash
python blender/scripts/import_mixamo.py --lista     # o que há e o que falta
python blender/scripts/import_mixamo.py             # ou: blender --background --python blender/scripts/import_mixamo.py
```

Isso cria `assets/animations/mixamo.glb` e liga o uso em `assets/animations/indice.json`. Cada clipe importado substitui o próprio de mesmo nome.
Para voltar atrás, ponha `{"mixamo": false}` no `indice.json`.

## Licença

- As condições da Adobe permitem usar as animações dentro de um jogo, inclusive comercial, mas não repassar os arquivos como acervo. Confira os termos atuais antes de publicar.
- Os FBX ficam fora do git (`blender/mixamo_fbx/.gitignore`). Este repositório é público: antes de enviar também o `mixamo.glb`, veja se isso está dentro dos termos.
- Nenhuma senha ou conta fica no projeto.

## O que foi testado

A conversão foi conferida com um FBX sintético, com os nomes de ossos do Mixamo e pose em T: os pés e as mãos bateram com o original.
**Nenhum FBX baixado do Mixamo foi testado**, porque não há conta aqui. Se algum falhar, os outros são importados e a mensagem diz qual foi.
