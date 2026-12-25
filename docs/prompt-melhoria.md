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

Nível Baixa, tela de 800 × 360. "Praça" é a praça de Jerusalém no mundo aberto; "campo" fica entre Sicar e Cesareia.

| Problema | Medida |
|---|---|
| O minimapa é redesenhado inteiro 20 vezes por segundo, com 20 ou mais ícones vetoriais e sombra em CSS | cerca de 9 ms por quadro na linha principal e uns 50 MB de lixo por segundo; a página chega a 1,2 GB antes de o navegador limpar |
| Muito trabalho por quadro | praça: 6,0 ms de JavaScript, 258 desenhos, 759 mil triângulos; campo: 4,2 ms, 201 e 514 mil |
| 26 pessoas avulsas, cada uma com um desenho só seu e malha completa | 26 dos cerca de 145 desenhos da cena e 56 mil triângulos |
| 1.700 objetos recalculam a posição em todo quadro, mesmo parados ou invisíveis | 0,6 a 0,9 ms, a maior fatia isolada do JavaScript |
| Lixo de JavaScript | 282 KB por quadro na praça, 159 KB no campo |
| Pixels caros: luz física completa, luz por imagem, 3 luzes direcionais (2 quase sempre apagadas), sombra com 17 leituras e chão com até 10 texturas | perto de 70% do tempo de desenho da cena |
| Sombras desenhadas com os modelos completos | mais 27% quando são refeitas |
| Sol e lua ligam e desligam a sombra no amanhecer e no anoitecer | todos os shaders são recompilados: engasgo |
| Carregamento | 3,5 s até o título e 9,7 a 11,3 s até o mundo aberto; só o terreno e as cidades gastam 1,4 s de processador |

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
| JavaScript por quadro | 6,0 ms | até 3,5 ms |
| Linha principal por quadro | 40,3 ms | até 28 ms |
| Desenhos | 258 | até 170 |
| Triângulos | 759 mil | até 400 mil |
| Lixo por quadro | 282 KB | até 90 KB |
| Tempo de desenho da cena, com sombra | 245 ms | até 130 ms |
| Entrada no mundo aberto | 9,7 a 11,3 s | até 7 s |

E mais: todos os testes de `tests/` passam, nenhum erro no console, saves antigos abrem, as 13 missões terminam nos dois caminhos.

## Entrega

- Commits pequenos na `main`, cada um com o que mudou e o ganho medido.
- `docs/performance.md` com a tabela de antes e depois.
- APK novo e artefato atualizado.
- Relatório curto: o que mudou, o que ficou de fora, o que **não** foi testado e quais valores ajustar.
