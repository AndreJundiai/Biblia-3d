# KAIROS — O Viajante do Tempo

Jogo 3D que roda direto no navegador (WebGL / Three.js) e é publicado no **GitHub Pages**.
André, programador de Jundiaí em 2027, acorda perto de Belém nos dias de Herodes e atravessa os acontecimentos do Novo Testamento:
dos Evangelhos, passando por Atos e pelas Epístolas, até as visões do Apocalipse.

▶ **Jogar:** `https://andrejundiai.github.io/Biblia-3d/` (depois de ativar o Pages; veja abaixo)

## Mundo aberto: a Terra de Israel

O jogo começa num mapa contínuo do século I, sem telas de carregamento entre as cidades: Jerusalém com o Templo,
Belém, Jericó, Sicar, Nazaré, Cafarnaum, Cesareia, o Mar da Galileia e o Mar Morto. Ande para onde quiser:

- **Montar** jumento, cavalo ou camelo; assobiar chama a sua montaria.
- **Conduzir** biga, carroça, carro de bois e raeda: peso, ladeira, derrapagem, dano e conserto. Compre ou alugue com o carpinteiro.
- **Moradores com rotina**: trabalham, conversam, compram, buscam água, sentam, leem, vão para casa à noite ou na chuva e fogem do perigo.
- **Trabalhar**: entregas com prazo, pesca, vinha, corrida de cavalos, limpar a estrada de salteadores.
- **Ajudar**: ovelha perdida, bom samaritano, esmolas, Zaqueu em Jericó.
- **Suspeita**: golpear, furtar ou atropelar diante de testemunhas chama soldados, patrulhas e cavaleiros.
  Fuja da vista deles, ou faça restituição com Zaqueu. Preso, você perde parte dos denários.
- **Descobrir**: rolos escondidos com parábolas, comércio, hospedaria, dia e noite, diário de coisas para tentar.
- **História**: os marcos dourados abrem os capítulos abaixo; ao fim de cada um você volta ao mundo aberto.

## Capítulos

| Cap. | Onde | Base bíblica | O que se faz |
|---|---|---|---|
| 0 | Jundiaí, 2027 | ficção | O apartamento, o computador, o sinal |
| 1 | Belém · A fuga na noite | Mt 1–2 · Lc 2 | Pastores e gruta; magos; **escolta** de famílias entre patrulhas |
| 2 | A voz no deserto | Mt 3–4 · Lc 3–4 | João no Jordão, batismo, tentação lida do texto |
| 3–4 | Mar da Galileia · Cafarnaum | Mt 4–9 · Mc 2–4 | Barco e tempestade, Sermão, paralítico, Mateus, dilemas dos vizinhos |
| 5 | Cinco pães · Lázaro | Jo 6; 11 | Repartir pão, recolher os doze cestos; estar com Marta e Maria |
| 6 | Jericó · A entrada em Jerusalém | Lc 10; 15; 18–19 · Mt 21 | Bartimeu, parábolas, Zaqueu, ramos e Templo |
| 7 | A noite da entrega | Mt 26–27 · Jo 13–19 | Ceia vista da porta, Getsêmani, **furtividade** até o pátio, Pedro, Pilatos |
| 8–9 | A cruz · O túmulo · Até o fim dos tempos | Mt 27–28 · Jo 19–21 · At 1 | Gólgota, manhã do terceiro dia, Tomé, comissão, ascensão |
| 10 | O nascimento da Igreja | At 2; 6–7 | Pentecostes, pão às viúvas, Estêvão |
| 11 | O caminho de Damasco | At 9 | Via romana, luz do céu, Ananias |
| 12 | Antioquia · Filipos · Atenas · Corinto · Éfeso · Naufrágio · Roma | At 11–28 | Coleta, prisão e terremoto, Areópago, oficina de tendas, tumulto, convés na tempestade, entrega das cópias |
| 13 | As cartas | Romanos a Judas | 21 comunidades, 21 cartas: ouvir o problema e achar a resposta; autoria e data |
| 14 | Patmos · As sete igrejas | Ap 1–3 | A gruta, os sete candelabros |
| 15 | A visão · Trombetas e juízo · A Nova Jerusalém | Ap 4–22 | Trono, selos, trombetas, taças, Babilônia, posições sobre os mil anos, a cidade santa |

A viagem no tempo é ficção. Cada capítulo separa o que está na Bíblia, a reconstrução provável, a interpretação e a ficção (`js/data/estudo.js` e `estudo2.js`),
e o celular KAIROS (`K`) mostra o andamento dos 15 capítulos. `B` abre o Modo Exegeta.

Sistemas: discernimento, coragem e empatia, conforme as escolhas nos diálogos,
códice com mais de 50 entradas (lugares, pessoas, eventos, cultura, epístolas),
mapa do Mediterrâneo para revisitar regiões, salvamento automático (localStorage),
áudio procedural (lira, drone modal, shofar, vento, ondas, multidão) e controles touch.

**Controles:** `WASD` andar · mouse olhar · `Shift` correr · `Espaço` pular · clique/`Q` cajado · `C` agachar ·
`F` montar ou subir no carro · `V` câmera do condutor · `H` assobiar · `E` interagir · `M` mapa · `J` códice · `X` desistir do trabalho · `Esc` pausa.
No celular há botões na tela.

As falas bíblicas são **paráfrases** com a referência ao lado, para consulta na sua Bíblia.
Jesus é representado como uma presença luminosa, sem rosto detalhado.

## Publicar no GitHub Pages

1. No GitHub: **Settings → Pages → Build and deployment → Source: _GitHub Actions_**.
2. Faça push (ou rode o workflow **Deploy GitHub Pages** em *Actions → Run workflow*).
   O workflow `.github/workflows/pages.yml` copia `index.html`, `css/`, `js/` e `assets/` e publica.
3. Se o deploy for recusado por regra de ambiente, em **Settings → Environments → github-pages**
   permita o branch usado (ou faça merge para `main`).

Não há etapa de build: Three.js r170 está em `js/vendor/` (licença MIT), então o site funciona offline.

## Aplicativo Android (APK)

`android/` tem um app pequeno que leva o jogo inteiro dentro dele e funciona sem internet. Como gerar e atualizar: [docs/android.md](docs/android.md).

## Rodar localmente

```bash
python3 -m http.server 8000
# abra http://localhost:8000
```

Atalhos de teste: `?regiao=efeso` abre direto numa região; `?todos` libera todos os capítulos no menu.

## Modelos, animações e testes

- [docs/blender.md](docs/blender.md): refazer ou editar os modelos · [docs/mixamo.md](docs/mixamo.md): trazer animações do Mixamo
- [docs/assets.md](docs/assets.md): origem e licenças · [docs/performance.md](docs/performance.md): medidas e níveis de qualidade

```bash
node tests/fisica.mjs                       # física dos carros
python3 blender/scripts/validate_assets.py  # modelos
python3 -m http.server 8123 &               # os de baixo precisam do servidor e do Playwright
node tests/moradores.js; node tests/carros.js; node tests/regras.js; node tests/celular.js; node tests/gravacao.js; node tests/kairos.js
node tests/jogabilidade.js                    # muretas, queda, carro preso, busca dos soldados, seta do objetivo
node tests/opcoes.js                          # opções, teclas, dicas (docs/acessibilidade.md)
node tests/capitulos.js; node tests/patrulha.js   # pontos alcançáveis a pé, patrulhas, gravações antigas
node tests/historia.js - herodes; node tests/historia.js herodes jordao   # ... trecho a trecho até: node tests/historia.js trombetas
```

## Arquitetura

O código espelha os módulos definidos para a versão Unreal Engine 5 (veja `docs/ARQUITETURA.md`):

```
js/
  core/        NT_Core            estado, save, entrada, ruído/PRNG
  world/       NT_WorldStreaming  céu/dia-noite, terreno, água, materiais, construtores, colisão 2.5D
  crowd/       NT_CrowdAI         multidões instanciadas (SoA/ECS), máquina de estados, rotina do dia (Routine), caminhos A* (Nav)
  vehicles/    carros: física, montagem e tráfego
  dialogue/    NT_DialogueAndLore diálogos ramificados com Capítulo:Versículo
  data/        códice e epístolas
  vfx/         NT_ApocalypseVFX   partículas GPU, trilhas, feixes de luz
  audio/       MetaSounds-like    síntese procedural WebAudio
  player/      jogador, câmera orbital, barco
  characters/  pessoas do Blender com esqueleto (People), figura leve de longe e animais, animados no vertex shader
  sandbox/     mundo aberto: geografia, cidades, trabalhos, suspeita, HUD (valores em config.js)
  regions/     um módulo por região (build + objetivos + roteiro)
  ui/          mapa, celular KAIROS e Modo Exegeta
```

`?prologo=0` no endereço começa direto no mundo aberto (usado pelos testes).
