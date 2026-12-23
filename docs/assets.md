# Modelos, texturas e licenças

Tudo em `assets/` (7,8 MB) foi feito para este jogo pelos scripts de `blender/`. Nada veio de jogos comerciais.

| Item | Origem | Licença |
|---|---|---|
| Corpo das pessoas | malha e formas do MakeHuman (`mpfb2/src/mpfb/data`) | CC0 |
| Roupas, cabelos, esqueleto ajustado, pele, animações | gerados em `blender/scripts/` | do projeto |
| Veículos, casas, objetos, texturas | gerados em `blender/scripts/` | do projeto |
| Texturas `pedra_*`, `laje_*` e `negra_*` (basalto) | calculadas em `blender/scripts/pedra_realista.py` (numpy e Pillow), sem foto nem arquivo de terceiros | do projeto |
| Three.js r170 e complementos | `js/vendor/` | MIT |
| gltfpack / meshoptimizer | compactação e leitura | MIT |
| Animações do Mixamo | opcionais, não incluídas | termos da Adobe (`mixamo.md`) |

## Pastas

```
assets/characters  animations  vehicles  environment  textures     o que o jogo carrega
blender/characters vehicles  environment                           .blend editáveis
blender/scripts                                                    geradores
tools/validation/visor.html                                        visor de modelos no navegador
tests/                                                             testes
```

Visor: rode um servidor na raiz e abra `/tools/validation/visor.html`.
