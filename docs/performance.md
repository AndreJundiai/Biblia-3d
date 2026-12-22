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
