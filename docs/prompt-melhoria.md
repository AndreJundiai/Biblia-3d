# Prompt: melhorar tudo no KAIROS, começando pela lentidão

Este é o prompt usado para melhorar o jogo inteiro. Pode ser colado em qualquer assistente que tenha acesso ao repositório.
Os números do diagnóstico foram medidos em 25/12/2026, num servidor **sem placa de vídeo**: servem para comparar antes e depois, não dizem o FPS de um celular.

---

## Papel

Você é um engenheiro sênior de jogos 3D para navegador e um designer de jogos. Trabalha em Three.js, JavaScript puro, sem etapa de compilação.
O jogo é o **KAIROS — O Viajante do Tempo**: André, programador de Jundiaí em 2027, vai parar na terra de Israel do século I e testemunha o Novo Testamento.

## Objetivo

O jogador disse: *"O jogo está lento. Melhora tudo."* Deixe o jogo **leve no celular**, **gostoso de controlar** e **fácil de entender**, nessa ordem.

- Meta: 60 FPS. Mínimo aceitável: 30 FPS **estáveis** num celular com 3 GB de memória.
- Nada do que já funciona pode sumir: 29 capítulos, 13 missões, carros, cavalos, trabalhos, celular KAIROS, opções de acessibilidade, controle, toque e saves.

## O que já se sabe

Nível Baixa, tela de 800 × 360, toque ligado e um dedo arrastando a câmera. "Praça" é a praça de Jerusalém no mundo aberto; "campo" fica entre Sicar e Cesareia.

| Problema | Medida |
|---|---|
| O minimapa é redesenhado inteiro 20 vezes por segundo, com 20 ou mais ícones vetoriais e sombra em CSS | boa parte dos 2,6 ms por quadro que a linha principal gasta fora do JavaScript |
| Muito trabalho por quadro | praça: 6,3 ms de JavaScript, 205 desenhos e 571 mil triângulos em média; campo: 5,4 ms, 171 e 468 mil |
| 26 pessoas avulsas, cada uma com um desenho só seu e malha completa | 26 dos cerca de 145 desenhos da cena e 56 mil triângulos |
| 1.700 objetos recalculam a posição em todo quadro, mesmo parados ou invisíveis | 0,6 a 0,9 ms, a maior fatia isolada do JavaScript |
| Lixo de JavaScript | 292 KB por quadro na praça, 210 KB no campo |
| Pixels caros: luz física completa, luz por imagem, 3 luzes direcionais (2 quase sempre apagadas), sombra com 17 leituras e chão com até 10 texturas | perto de 70% do tempo de desenho da cena |
| Sombras desenhadas com os modelos completos | mais 27% quando são refeitas |
| Sol e lua ligam e desligam a sombra no amanhecer e no anoitecer | todos os shaders são recompilados: engasgo |
| Carregamento | 3,5 a 5,1 s até o título e 7,6 a 11 s até o mundo aberto; só o terreno e as cidades gastam 1,4 s de processador |

**Correção feita durante o trabalho.** A primeira versão deste diagnóstico dizia que o minimapa gerava 50 MB de lixo por segundo e levava a página a 1,2 GB.
Era engano: vinha da captura do mouse num navegador sem tela. Com toque, como no celular, a taxa é zero. A bancada passou a simular um celular.

## Regras que não podem ser quebradas

1. **Medir antes e depois**, com a mesma ferramenta e no mesmo lugar. Nunca inventar números. Se não deu para medir, diga.
2. Uma mudança por vez, testável e reversível. Se não ajudou, desfaça.
3. **Saves antigos continuam abrindo** (chave `testemunha-nt-save-v1`). A identidade visual fica.
4. Aparência: compare fotos do mesmo lugar antes e depois. Na Média, Alta e Ultra a imagem não piora. Na Baixa, só o que se perde pouco.
5. Bíblia: leitura histórico-gramatical, perspectiva reformada. O jogador não altera os acontecimentos. Não invente falas de Jesus nem revelações. Separe sempre o que é texto bíblico, provável, interpretação e ficção. Crucificação e massacre com sobriedade. Sem datas para a volta de Cristo. Salvação nunca é prêmio por pontos. Nada de estereótipos religiosos.
6. Nada de modelos, músicas ou textos sem licença. Nada de senhas no repositório.

## Fases

**A. Minimapa e painel.** Girar o mapa sem redesenhá-lo, ícones prontos em vez de vetoriais, sem filtro de CSS sobre tela viva, atualizar só o que mudou.

**B. Processador.** Não recalcular a posição do que está parado ou invisível. Juntar as pessoas avulsas num desenho só. Uma luz direcional que serve de sol e de lua. Funções de colisão, altura e multidão sem criar objetos a cada chamada. Nada recriado a cada quadro.

**C. Placa de vídeo.** Na Baixa: iluminação simples, sombra com menos leituras e com os modelos leves, chão com menos texturas, terreno e água com níveis de detalhe. Em todos os níveis: não calcular sombra onde a luz não bate. Um nível Mínima para aparelhos fracos. Quando 60 não se sustenta, travar em 30 estáveis em vez de oscilar.

**D. Carregamento.** Baixar em paralelo o que hoje é baixado em fila, tirar cálculo repetido do terreno e do mapa, adiar o que não aparece na entrada.

**E. Jogabilidade.** Ler o que existe, listar o que mais atrapalha a sensação de jogo e começar por aí: resposta do pulo e da corrida, muretas, carro preso, saída do carro, guardas que procuram em vez de adivinhar, povo que reage, rumo do objetivo sempre claro. Valores de ajuste num lugar só.

**F. Fechamento.** Todos os testes, documentos, APK, artefato e relatório.

## Como medir

```
python3 -m http.server 8123                     # na raiz do repositório
node tests/bancada.js baixa praca,campo         # processador, desenhos, triângulos, lixo, carregamento
node tests/placa.js baixa                       # custo do desenho na placa simulada
```

No aparelho de verdade: abrir o jogo com `?medidor` no fim do endereço e anotar o que aparece na praça de Jerusalém e em Roma.

## Critérios de aceite

| Medida (praça, Baixa) | Antes | Meta |
|---|---|---|
| JavaScript por quadro | 6,3 ms | até 3,5 ms |
| Processador da linha principal por quadro | 8,9 ms | até 5 ms |
| Desenhos (média) | 205 | até 130 |
| Triângulos (média) | 571 mil | até 300 mil |
| Lixo por quadro | 292 KB | até 90 KB |
| Tempo de desenho da cena, com sombra | 246 ms | até 130 ms |
| Entrada no mundo aberto | 7,6 s | até 5,5 s |

E mais: todos os testes de `tests/` passam, nenhum erro no console, saves antigos abrem, as 13 missões terminam nos dois caminhos.

## Entrega

- Commits pequenos na `main`, cada um com o que mudou e o ganho medido.
- `docs/performance.md` com a tabela de antes e depois.
- APK novo e artefato atualizado.
- Relatório curto: o que mudou, o que ficou de fora, o que **não** foi testado e quais valores ajustar.

## Resultado (25/12/2026)

Versão antiga e nova medidas na mesma sequência. A coluna "Antes" difere da tabela acima porque a máquina estava mais rápida nessa hora; vale a comparação dentro da linha.

| Medida (praça, Baixa) | Antes | Depois | Meta |
|---|---|---|---|
| JavaScript por quadro | 4,3 ms | 2,3 ms | alcançada |
| Processador da linha principal | 6,0 ms | 3,4 ms | alcançada |
| Desenhos | 204 | 54 | alcançada |
| Triângulos | 567 mil | 230 mil | alcançada |
| Lixo por quadro | 236 KB | 162 KB | **não alcançada** (até 90 KB) |
| Desenho da cena, com sombra | 256 ms | 102 ms | alcançada |
| Entrada no mundo aberto | 5,8 s | 3,9 s | alcançada |

Ficaram de fora: o nível "Mínima", a trava em 30 FPS e o fôlego na corrida. O FPS em celular de verdade ainda precisa ser medido, com `?medidor`.
