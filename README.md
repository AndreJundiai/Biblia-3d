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

| Ato | Região | Base bíblica | Mecânicas |
|---|---|---|---|
| I — Evangelhos | Belém de Judá (noite) | Mt 2 · Lc 2 | Pastores, a estrela, a gruta |
| I | Cafarnaum e Mar da Galileia | Mt 4–8 · Mc 4 · Lc 5 | Vila de basalto, multidão reunida no Sermão do Monte, barco com ondas de Gerstner e tempestade |
| I | Jerusalém | Mt 21–28 · Jo 12–20 | Entrada com ramos, Templo de Herodes, trevas no Gólgota, túmulo vazio |
| II — Atos | Estrada para Damasco | At 9 | Via romana, luz do céu, Ananias na rua Direita |
| II | Éfeso | At 19 | **Furtividade** no tumulto dos ourives, recolher manuscritos |
| II | Roma | At 28 · Romanos a Judas | Paulo preso, cartas da prisão, entrega das 14 epístolas à igreja |
| III — Apocalipse | Ilha de Patmos | Ap 1 | A gruta, a voz como trombeta |
| III | A porta aberta no céu | Ap 4–8 | Mar de vidro, trono, 24 anciãos, os **sete selos** (cavaleiros, terremoto, silêncio) |
| III | A Nova Jerusalém | Ap 21–22 | Muros de jaspe, 12 portas de pérola, rio da vida, árvore da vida |

A viagem no tempo é ficção. Cada capítulo separa o que está na Bíblia, a reconstrução provável, a interpretação e a ficção (`js/data/estudo.js`),
e o celular KAIROS (`K`) mostra quais dos 15 capítulos planejados já existem. `B` abre o Modo Exegeta.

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
node tests/historia.js - jerusalem; node tests/historia.js jerusalem damasco; node tests/historia.js damasco roma; node tests/historia.js roma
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
