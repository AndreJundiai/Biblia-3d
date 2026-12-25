# Desempenho

## O que foi medido, e o que não foi

As medidas abaixo vêm de `node tests/desempenho.js <nível>`, num servidor **sem placa de vídeo**. Elas dizem quanto trabalho o jogo manda
para a placa e quanto custa a lógica; **não dizem o FPS**. As metas de 30 e 60 FPS não foram verificadas em computador nem em celular de verdade.

Para medir na sua máquina: abra o jogo, entre no mundo aberto, aperte F12 e rode `await __game.medir()` no console (10 s). Repita em cada nível.

| Lugar | Baixa | Média | Alta | Ultra |
|---|---|---|---|---|
| Belém | 173 · 654 mil | 191 · 828 mil | 232 · 875 mil | 202 · 883 mil |
| Jerusalém, praça | 373 · 1.081 mil | 415 · 1.460 mil | 437 · 1.557 mil | 485 · 1.705 mil |
| Cafarnaum | 194 · 502 mil | 242 · 661 mil | 279 · 674 mil | 271 · 697 mil |
| Cesareia | 127 · 450 mil | 157 · 596 mil | 157 · 631 mil | 157 · 647 mil |
| Campo aberto | 297 · 701 mil | 258 · 899 mil | 297 · 957 mil | 276 · 1.015 mil |

Chamadas de desenho · triângulos, num quadro que inclui as sombras. No nível baixo, as sombras são refeitas a cada dois quadros.
As quantidades variam um pouco a cada vez, porque as pessoas andam.

Lógica (gente, animais, carros, física, caminhos): mediana de 1 a 6 ms por quadro. Há picos de 6 a 17 ms logo depois de o jogador ser levado
de uma cidade a outra, e até uns 80 ms com dois testes disputando o processador. Memória de JavaScript: 60 a 70 MB. Modelos: 5,6 MB.

Antes da última rodada de otimização, o nível médio desenhava 1.888 mil triângulos na praça de Jerusalém e 1.330 mil em Belém.

## Níveis

| | Baixa | Média | Alta | Ultra |
|---|---|---|---|---|
| Resolução máxima (× tela) | 1 | 1,25 | 2 | 2 |
| Antisserrilhado | não | MSAA 2× | MSAA 4× | MSAA 4× + SMAA |
| Sombra | 1024 | 2048 | 4096 | 4096 |
| Pessoas detalhadas ao mesmo tempo | 5 | 10 | 18 | 30 |
| Oclusão ambiente (GTAO) | não | não | não | sim |
| Brilho (bloom) | não | sim | sim | sim |
| Tochas que iluminam | 2 | 3 | 3 | 5 |

O menu de pausa troca o nível. Celulares começam no baixo. Se o jogo ficar abaixo de 27 FPS, ele desce um nível sozinho, a menos que você tenha escolhido um.

## Técnicas

- **Lotes:** casas e objetos de todo o mapa em um `BatchedMesh` por material, com LOD e distância por peça.
- **Gente:** de perto, modelos do Blender em dois LODs, reaproveitados de uma reserva; de longe, uma figura leve instanciada. Cidade longe dorme.
- **Caminhos:** A* numa grade preenchida só onde alguém passa, com 1,2 ms por quadro no máximo para a fila.
- **Mar:** malha densa perto da câmera e larga ao longe.
- **Carregamento:** GLB com meshopt, texturas WebP, shaders compilados antes de abrir a região.

## Fase 3: antes e depois

Mesma ferramenta e mesmo ponto (a chegada em cada região), num quadro que inclui as sombras. Chamadas de desenho · mil triângulos.

| Região (nível) | Antes | Depois |
|---|---|---|
| Jerusalém (Baixa) | 1.317 · 2.288 | 179 · 718 |
| Éfeso (Baixa) | 1.035 · 1.612 | 171 · 423 |
| Galileia (Baixa) | 330 · 1.905 | 134 · 457 |
| Gólgota (Baixa) | 255 · 1.900 | 101 · 219 |
| Pães e peixes (Baixa) | 155 · 1.287 | 66 · 389 |
| Antioquia (Baixa) | 435 · 598 | 116 · 224 |
| Mundo aberto, chegada (Baixa) | 168 · 647 | 146 · 307 |
| Visão, Nova Jerusalém (Baixa) | 287 · 512, 354 · 451 | 287 · 512, 356 · 469 (sem mudança) |
| Jerusalém (Alta) | 1.295 · 3.028 | 170 · 947 |
| Roma (Alta) | 508 · 1.664 | 212 · 449 |
| Éfeso (Alta) | 1.054 · 1.625 | 186 · 432 |

- Memória temporária no mundo aberto: 638 → 439 KB por quadro. Lógica pura do mundo: 0,80 ms antes e depois.
- Passe final (tone mapping, sRGB e gradação num só): diferença máxima de 1 em 255 contra os dois passes antigos.
- Tentado e desfeito: `antialias: false` no canvas. Sem placa de vídeo não deu para provar ganho.
- `tests/moradores.js` tem um limite de tempo de relógio (12 ms por passo) que falha quando a máquina está ocupada, também na versão anterior.

**FPS e tempo de GPU em aparelho real continuam sem medição.** Para medir: menu de pausa → "Medidor de desempenho", ou `?medidor` no endereço.

Como funciona: `CrowdSet` (Humanoid.js) escolhe a malha de cada pessoa pela distância e não desenha quem está fora da tela;
`world.fixed()` (World.js) marca o que nunca se move e `world.bake()` junta tudo em lotes por material (Batch.js). Peça que se move
leva `userData.moves = true`; `grass()` faz canteiros de 32 m que rareiam com a distância.

## Fase 4: rodar em qualquer aparelho

- **Nível automático** (`js/core/Desempenho.js`): escolhe Baixa, Média ou Alta pela placa, memória e núcleos que o navegador informa. A Ultra só entra à mão. O nível só desce sozinho, e o que foi aprendido fica guardado. Quem já tinha escolhido um nível continua com ele.
- **Resolução automática**: janelas de 2 s; abaixo de 50 FPS baixa até metade, com folga volta a subir. Se descer não ajuda (processador lento, tela travada em 30), devolve a resolução e espera. Pode ser fixada no menu de pausa.
- **Entrada**: teclado, mouse, toque e controle, trocando na hora para o último usado. Botões do controle: `js/core/Controle.js`.
- **Falhas**: sem WebGL 2, navegador antigo, arquivo que não carregou e queda da placa de vídeo mostram um aviso (`js/aviso.js`); na queda, o progresso é gravado antes.
- Testes: `node tests/regulador.mjs` (aparelhos simulados), `tests/controle.js` (controle simulado), `tests/semgl.js`.
- **Não testado em aparelho real**: controle físico, iPhone, notebook com tela de toque, e se o palpite de nível acerta em cada celular.

## Fase 5: amostra gráfica (só Jerusalém no mundo aberto)

`js/world/Amostra.js`. Liga e desliga em pausa → "Imagem nova em Jerusalém", ou `?amostra=0`. Fora da cidade e nos capítulos nada muda.

- Pedra e lajes novas (1,4 MB no total; na Baixa só entram as duas de cor), casas com reboco falhado, sujeira e sombra de contato no pé das paredes, luz, céu e gradação recalibrados, poeira no ar a partir da Média.
- Custo contado aqui: mesmas chamadas e triângulos com ela ligada ou desligada (Baixa 202 e 206; Alta 247 e 244: a diferença é gente andando). O que aumenta é a conta por pixel e a memória de textura.
- **Milissegundos por efeito: sem medição**, porque o servidor não tem placa de vídeo. No aparelho: ligue o medidor, pare na praça e compare o tempo de GPU com a opção ligada e desligada.
- Teste: `node tests/amostra.js`.

### Extensão ao mundo aberto e aos capítulos (aprovada)

O botão agora se chama "Imagem nova" e vale em todas as regiões, menos Jundiaí e as visões do Apocalipse. `js/world/Amostra.js` cuida do mundo aberto e dos estilos de parede; `js/world/Cenario.js`, dos capítulos.

- Cada lugar com o seu material: calcário (Jerusalém, Belém, Nazaré, Sicar), basalto (Cafarnaum e Galileia), adobe (Jericó), reboco pintado e telha (Cesareia, Roma, Éfeso, Corinto, Filipos, Antioquia).
- Calçamento só em cidade e estrada romana; nas aldeias, terra batida.
- Janelas, vergas, vigas, parapeito e telhado das casas dos capítulos são geometria e continuam com a imagem nova desligada.
- Corrigido em todos os níveis: metade das lâminas de capim saía preta.

Chamadas de desenho / mil triângulos no ponto de partida (Baixa, 800 x 450; variam alguns por cento com as pessoas em cena):

| Lugar | Antes | Depois |
|---|---|---|
| Éfeso | 170 / 423 | 146 / 428 |
| Roma | 170 / 415 | 189 / 456 |
| Jerusalém (capítulo) | 170 / 701 | 175 / 703 |
| Antioquia | 120 / 224 | 119 / 224 |
| Galileia | 137 / 482 | 135 / 410 |
| Damasco | 105 / 291 | 111 / 262 |
| Cafarnaum (mundo aberto) | 281 / 680 | 253 / 614 |
| Cesareia (mundo aberto) | 282 / 759 | 279 / 756 |

O tempo da placa de vídeo (ms) e o FPS **não foram medidos**: aqui não há GPU.

## O jogo estava lento: antes e depois (25/12/2026)

Medido com `tests/bancada.js` e `tests/placa.js`, celular simulado de 800 × 360, nível Baixa, versão antiga e nova na mesma sequência, num servidor **sem placa de vídeo**.
Os tempos servem para comparar as duas versões; **não dizem o FPS de um celular**. O pedido completo está em `docs/prompt-melhoria.md`.

| Praça de Jerusalém | Antes | Depois | Meta |
|---|---|---|---|
| JavaScript por quadro | 4,3 ms | 2,3 ms | até 3,5 |
| Processador da linha principal por quadro | 6,0 ms | 3,4 ms | até 5 |
| Desenhos por quadro | 204 | 54 | até 130 |
| Triângulos por quadro | 567 mil | 230 mil | até 300 mil |
| Lixo de JavaScript por quadro | 236 KB | 162 KB | até 90 (**não alcançada**) |
| Desenhar a cena, com sombra (placa simulada) | 256 ms | 102 ms | até 130 |
| Tela inicial | 3,6 s | 2,5 s | |
| Entrar no mundo aberto | 5,8 s | 3,9 s | até 5,5 |

| Campo aberto | Antes | Depois |
|---|---|---|
| JavaScript por quadro | 3,6 ms | 1,7 ms |
| Processador da linha principal por quadro | 5,1 ms | 2,8 ms |
| Desenhos · triângulos | 190 · 482 mil | 33 · 155 mil |
| Lixo de JavaScript por quadro | 201 KB | 94 KB |

No nível Alta, o desenho da praça com sombra foi de 798 para 447 ms na placa simulada (medido antes da etapa de jogabilidade).

Como funciona: `Motor.js` só recalcula a posição do que se move; `Lotes.js`, `Mosaico.js` e `Fila.js` juntam casas, terreno, gente e plantas em poucos desenhos;
`Luz.js` troca a sombra e a luz do céu por contas mais baratas; `Ruido.js` usa ruído pronto em textura; `Folga.js` prepara o mundo aberto enquanto a tela inicial está aberta;
`tools/precarga.js` escreve em `index.html` a lista de módulos a baixar em paralelo (rode de novo ao criar ou apagar arquivos em `js/`).

**Correções.** O commit `0ca15f5` diz "praça 115 → 75 desenhos": aquele lugar era a chegada perto de Belém, não a praça.
O diagnóstico inicial de 50 MB de lixo por segundo no minimapa era engano da ferramenta (captura do mouse sem tela).

**Não testado:** FPS e placa de vídeo em aparelho real, Safari, Firefox, chuva e relâmpago depois da troca das luzes.
