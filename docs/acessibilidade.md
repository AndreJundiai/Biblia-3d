# Opções, acessibilidade e tutorial

Menu principal ou Pausa → **Opções e acessibilidade**. Tudo fica guardado no aparelho (`kairos-opcoes`), fora do save da história, e começa no padrão antigo.

| Opção | O que faz |
|---|---|
| Tamanho do texto | Normal (16 px), Grande (19 px), Muito grande (22 px) |
| Alto contraste | fundo quase preto, texto branco, bordas claras; liga sozinho se o sistema pedir |
| Cores do mapa | cores seguras para daltonismo. A **forma** também diferencia sempre: soldado é triângulo, carro é quadrado |
| Legendas de sons | alarme, balido, assobio, batida, estrondo… escritos na tela. As falas já são todas em texto |
| Tremor da câmera | normal, pouco, nenhum (também reduz a abertura do campo de visão em velocidade); nenhum se o sistema pede menos movimento |
| Vibração | no controle e no celular, junto dos impactos |
| Velocidade do olhar, olhar vertical | sensibilidade e inversão |
| Correr / Agachar | segurar a tecla, ou ligar e desligar |
| Teclas | 18 ações trocáveis; tecla ocupada troca com a outra ação, então nada fica sem tecla. Setas e Esc são fixas |
| Dicas, Tutorial | desligar, ou rever desde o começo |

**Dicas** (`js/ui/Dicas.js`): aparecem uma vez, na hora em que servem (primeira patrulha, primeira perseguição, vida baixa, primeiro carro) e somem quando o jogador faz o que ensinam. Para criar outra, acrescente uma linha em `DICAS`.

**Sensação de jogo**: pulo apertado até 0,13 s antes de tocar o chão, ou até 0,1 s depois de sair da beirada, vale; a câmera não entra mais em carros e animais atrelados. Velocidades, alturas e dano não mudaram.

Teste: `node tests/opcoes.js`. **Não testado em aparelho real**: vibração (celular e controle físico) e leitor de tela.
