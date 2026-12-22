# Arquitetura — da especificação UE5 para a versão Web (GitHub Pages)

A especificação original do projeto mira a **Unreal Engine 5** (C++20, Lumen, Nanite, World Partition,
MetaHumans, Mass Entity, Niagara, Chaos, MetaSounds). A UE5 **não exporta para a Web**: o export HTML5
foi removido na UE 4.24, e o Pixel Streaming precisa de servidores com GPU. O GitHub Pages só hospeda
arquivos estáticos, então a versão jogável publicada aqui é uma implementação WebGL (Three.js) que
mantém a mesma divisão de módulos, para que o design e os dados possam ser levados depois para a UE5.

## Correspondência de sistemas

| Especificação UE5 | Implementação Web | Arquivo |
|---|---|---|
| `NT_Core`: estado global, save, progressão canônica | `GameState` (eventos, missões, virtudes, cartas, localStorage) | `js/core/GameState.js` |
| `NT_WorldStreaming`: World Partition / Level Streaming | `World` por região: carrega, constrói e descarta a GPU a cada troca, atrás de um fade | `js/world/World.js`, `js/main.js` (`loadRegion`) |
| Lumen + ciclo dia/noite pela latitude | Céu Rayleigh/Mie (`Sky`), sol calculado para 31,8° N, sombras PCF que seguem o jogador, névoa exponencial, ACES | `js/world/Environment.js` |
| Nanite / fotogrametria | Geometria procedural e texturas geradas em canvas (cantaria herodiana com margem rebaixada, basalto, mármore) | `js/world/Materials.js`, `js/world/Builders.js` |
| Water System / Gerstner Waves | Gerstner de 4 ondas no vertex shader do `MeshStandardMaterial` + mesma soma na CPU para flutuação do barco | `js/world/Water.js` |
| `NT_CrowdAI`: Mass Entity + State Trees | Estrutura de arrays (SoA), `InstancedMesh`, hash espacial para separação, estados WANDER/GATHER/KNEEL/FLEE/PATROL/CHASE, cone de visão para furtividade | `js/crowd/Crowd.js` |
| `NT_DialogueAndLore` | Diálogos com `r: 'Mt 5:3'`, escolhas que alteram virtudes e flags, desbloqueio do códice | `js/dialogue/Dialogue.js`, `js/data/codex.js` |
| `NT_ApocalypseVFX`: Niagara, volumétricos, Chaos | Emissores de partículas em shader, trilhas de cometa, feixes de luz com fresnel, bloom (UnrealBloomPass), tremor de câmera | `js/vfx/Particles.js`, `js/regions/visao.js` |
| MetaHumans + Chaos Cloth | Pessoas do Blender com esqueleto e mistura de clipes; de longe, figura leve instanciada | `js/characters/People.js`, `js/characters/Humanoid.js` |
| Chaos Vehicles | Física própria a 120 passos por segundo: tração animal, atrito por piso, ladeira, derrapagem, dano | `js/vehicles/physics.js`, `Cart.js`, `Traffic.js` |
| NavMesh | Grade com A* sob demanda e orçamento por quadro; rotina por hora | `js/crowd/Nav.js`, `js/crowd/Routine.js` |
| MetaSounds | WebAudio: drone modal, lira Karplus-Strong, reverb de convolução, ruído filtrado para vento/ondas/multidão, shofar | `js/audio/AudioEngine.js` |

## Mundo aberto (`js/regions/terra.js` + `js/sandbox/`)

- `geography.js`: cidades, estradas, relevo em blocos com máscara pintada e arte do mapa.
- `towns.js`: geometria das cidades fundida por material, vegetação instanciada com descarte por distância, grama que segue o jogador.
- `Sandbox.js`: suspeita e soldados, salteadores, montarias, lojas e trabalhos.
- `content.js`: textos; `config.js`: todos os valores de equilíbrio; `HUD.js`: minimapa e mapa grande.
- Resumo de design e lista de funcionalidades: `design/game-brief.md`.
- `main.js` baixa a qualidade sozinho se os quadros ficarem lentos.

## Regras de memória e desempenho aplicadas

- Uma região viva por vez; `World.clear()` descarta geometrias e materiais ao trocar.
- Multidões em poucos draw calls (`HumanoidSet`, `InstancedMesh` com atributos por pessoa).
- Pedras e props repetidos instanciados; colisão 2.5D barata (caixas giradas, círculos, plataformas, rampas).
- `renderer.compile()` antes de revelar a região, para evitar engasgos de compilação de shader.
- Quatro níveis de qualidade no menu de pausa; padrão Baixa em telas touch. Medidas em `performance.md`.

## Como adicionar uma região

Para um capítulo em forma de missões, use `cena({...})` de `js/regions/cenas.js` (exemplos em `js/regions/capitulos/`): cenário em `montar`, pessoas em `gente`
e uma lista de `passos` dos tipos conversar, `visitar`, `escoltar` e `seguir`. Depois acrescente o capítulo em `STORY` (`content.js`), em `REGIONS` (`main.js`) e o estudo em `estudo2.js`.

Para uma região livre, crie `js/regions/minha-regiao.js` exportando:

```js
export default {
  id, act, title, ref, era,
  env: { fixedTime, time, fog, fogColor, vision? },
  mood: { root, scale, density, wind, crowd, waves },
  spawn: { x, z, heading },
  build(ctx) { /* terreno, construções, multidões, ctx.world.interact({...}) */ },
  objective(state) { return 'texto do objetivo'; },
};
```

Registre-a em `REGIONS` (`js/main.js`) e em `GEO` (`js/ui/MapView.js`).
