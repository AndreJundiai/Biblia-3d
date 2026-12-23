# Missões: lista e como criar novas

As missões são só dados: `js/missoes/dados.js` (principais) e `js/missoes/dados2.js` (secundárias e desafios).
O motor (`Missoes.js`), os tipos de passo (`Tipos.js`) e os objetos de cena (`Objetos.js`) não precisam mudar.
A duração é uma estimativa de quem escreveu, não foi medida com jogadores.

| Id | Nome | Onde começa | Aparece depois de | O que fica |
|---|---|---|---|---|
| `poco` | O poço entre dois povos | Dina, Sicar | capítulo dos pães | água que cura; a praça muda |
| `barco` | O barco que não voltou | Tirza, Cafarnaum | tempestade | travessia do lago |
| `casa` | A casa marcada | Noa, Belém | Herodes | manto escuro |
| `balancas` | As duas balanças | Zaqueu, Jericó | Jericó | preços justos |
| `noite` | Cartas na noite | Rode, Jerusalém | Pentecostes | casa amiga em Cesareia |
| `dracma` | A dracma perdida | Marta, Nazaré | desde o início | pão de graça |
| `oleiro` | O oleiro cego | Tobias, Belém | desde o início | a oficina abre ou fecha |
| `quinto` | O cavalo do centurião | Quinto, Cesareia | desde o início | sela |
| `noivo` | O noivo atrasado | Joel, Cafarnaum | desde o início | lamparina |
| `inscricao` | A inscrição | Eliezer, Jerusalém | desde o início | ficha no Códice |
| `mensageiro` | Mensageiro do dia | Lúcio, Jerusalém | sempre, repetível | medalha |
| `ovos` | Ovos na carroça | Hadassa, Jericó | sempre, repetível | paga por cesto inteiro |
| `sombra` | Sombra | Rufo, Jerusalém | sempre, repetível | uma ronda a mais por vitória |

## Criar uma missão
Copie uma missão curta (`dracma`), troque o `id` e ponha na lista. Ela já ganha marcador, diário, retomada e gravação.

```js
{ id: 'figos', nome: 'Os figos', classe: 'secundaria', em: ['jerico', 5, 5], dono: { nome: 'Ana', traje: R.mulher }, dif: 'Fácil', min: 4,
  motivo: 'Uma frase para o diário.', sim: 'Eu ajudo',
  camadas: { bib: '...', his: '...', teo: '...', fic: '...' },          // obrigatório: o que é o quê
  oferta: [['dono', 'Fala.'], ['dono', 'Última fala: ganha aceitar ou recusar.']],
  passos: [ { id: 'busca', tipo: 'pegar', obj: 'Texto do objetivo', itens: [{ em: ['jerico', 9, 2], nome: 'Pegar figos', obj: 'cesto' }] } ],
  final: [['dono', 'Obrigada.']], lembra: [['dono', 'Oi de novo.']], premio: { denarios: 3 } }
```

**Lugares:** `['jerico', 5, 5]` é a praça mais 5 m a leste e 5 m ao sul; `[x, z]` é o mapa; `'$destino'` é o sorteado em `sorteia`.

**Tipos de passo:** `ir` (em, r, aPe) · `falar` (com, falas) · `pegar` (itens, ordem, errado, dica) · `enigma` (pergunta, opcoes) · `seguir` (quem, rota) · `perseguir` (quem, rota, v) · `ritmo` (em, vezes) · `esperar` (em, s).

**Em qualquer passo:** `se` (só se a escolha foi tal), `hora` (0 = meia-noite, 0.5 = meio-dia), `antes`/`fim` (falas), `seguem` (quem acompanha), `carro`, `cavalo`, `fragil`, `tempo`, `falha`, `guardas`, `visto`, `leva`, `poe`.

**Fala:** `['quem', 'texto', { r: 'Lc 15:9', se, escolhas }]`. Sem `r`, a tela avisa que a fala foi criada para o jogo. Escolha: `{ t, marca: ['chave', 'valor'], v: 'fe|esperanca|amor', custa, falas }`. O valor marcado serve em `se`, `final`, `lembra`, `mundo` e `fama`.

**Consequências:** `mundo` põe objetos, gente e grupos conforme a escolha; `fama` é o que os moradores comentam, perto e longe.

## O que não pode
- Falas novas de Jesus ou revelações apresentadas como bíblicas. Use paráfrase com referência em `r`.
- Mudar um fato bíblico, ou tratar a salvação como prêmio.
- Evidência inventada sem dizer, em `fic`, que é ficção.

## Travamentos evitados
Item não se perde (volta com o passo), personagem de missão não morre, passo fora de ordem não conta, desistir guarda o progresso, falhar volta ao começo do passo com um pouco mais de folga, e fechar o jogo retoma no mesmo passo. Saves antigos abrem normalmente.

## Testar
`node tests/missoes.js dados` confere textos, camadas e se cada lugar é alcançável. `node tests/missoes.js figos` joga a missão com três escolhas diferentes, falhando e guardando no meio (`ESC=0` faz só a primeira). `node tests/missoes_save.js meio|fim|antigo` fecha e reabre o jogo.
O robô se teleporta entre os pontos e tira os guardas do caminho: ele prova que a missão termina, não que a dificuldade está boa.
