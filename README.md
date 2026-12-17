# Testemunha — Novo Testamento 3D (de Mateus a Apocalipse)

Jogo 3D que roda direto no navegador (WebGL / Three.js) e é publicado no **GitHub Pages**.
Você é uma testemunha anônima do século I d.C. e caminha pelos acontecimentos do Novo Testamento:
dos Evangelhos, passando por Atos e pelas Epístolas, até as visões do Apocalipse.

▶ **Jogar:** `https://andrejundiai.github.io/Biblia-3d/` (depois de ativar o Pages; veja abaixo)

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

Sistemas: virtudes de 1Co 13:13 (fé, esperança, amor) ganhas por escolhas nos diálogos,
códice com mais de 50 entradas (lugares, pessoas, eventos, cultura, epístolas),
mapa do Mediterrâneo para revisitar regiões, salvamento automático (localStorage),
áudio procedural (lira, drone modal, shofar, vento, ondas, multidão) e controles touch.

**Controles:** `WASD` mover · `Shift` correr · `Ctrl`/`C` agachar · arrastar o mouse gira a câmera · roda do mouse aproxima ·
`E` interagir · `Espaço` avançar diálogo · `1–3` escolhas · `J` códice · `M` mapa · `Esc` pausa.

As falas bíblicas são **paráfrases** com a referência ao lado, para consulta na sua Bíblia.
Jesus é representado como uma presença luminosa, sem rosto detalhado.

## Publicar no GitHub Pages

1. No GitHub: **Settings → Pages → Build and deployment → Source: _GitHub Actions_**.
2. Faça push (ou rode o workflow **Deploy GitHub Pages** em *Actions → Run workflow*).
   O workflow `.github/workflows/pages.yml` copia `index.html`, `css/` e `js/` e publica.
3. Se o deploy for recusado por regra de ambiente, em **Settings → Environments → github-pages**
   permita o branch usado (ou faça merge para `main`).

Não há etapa de build: Three.js r170 está em `js/vendor/` (licença MIT), então o site funciona offline.

## Rodar localmente

```bash
python3 -m http.server 8000
# abra http://localhost:8000
```

Atalhos de teste: `?regiao=efeso` abre direto numa região; `?todos` libera todos os capítulos no menu.

## Arquitetura

O código espelha os módulos definidos para a versão Unreal Engine 5 (veja `docs/ARQUITETURA.md`):

```
js/
  core/        NT_Core            estado, save, entrada, ruído/PRNG
  world/       NT_WorldStreaming  céu/dia-noite, terreno, água, materiais, construtores, colisão 2.5D
  crowd/       NT_CrowdAI         multidões instanciadas (SoA/ECS), hash espacial, máquina de estados
  dialogue/    NT_DialogueAndLore diálogos ramificados com Capítulo:Versículo
  data/        códice e epístolas
  vfx/         NT_ApocalypseVFX   partículas GPU, trilhas, feixes de luz
  audio/       MetaSounds-like    síntese procedural WebAudio
  player/      jogador, câmera orbital, barco
  regions/     um módulo por região (build + objetivos + roteiro)
  ui/          mapa
```
