# Relatório final (fase 9)

## Antes e depois
Chamadas de desenho · mil triângulos. Medido num computador sem placa de vídeo: vale para comparar trabalho por quadro, **não é FPS**.

| Lugar (Baixa) | Antes da otimização | Depois |
|---|---|---|
| Jerusalém, capítulo | 1.317 · 2.288 | 179 · 718 |
| Éfeso | 1.035 · 1.612 | 171 · 423 |
| Galileia | 330 · 1.905 | 134 · 457 |
| Gólgota | 255 · 1.900 | 101 · 219 |

Efeito das missões, mesma câmera, na Baixa: Belém 134 · 404 → 135 · 409. Cada personagem que oferece missão custa 1 a 2 chamadas e cerca de 3 mil triângulos. Memória: 68 MB antes e depois. Medidas feitas em sequência variam mais que isso, porque moradores e animais se movem (Cafarnaum: 258 a 279 chamadas).

Perfis com as missões:

| Lugar | Baixa | Média | Alta | Ultra |
|---|---|---|---|---|
| Sicar | 213 · 728 | 206 · 788 | 229 · 940 | 268 · 1.040 |
| Jerusalém | 273 · 765 | 244 · 808 | 308 · 1.062 | 296 · 1.123 |
| Cafarnaum | 279 · 677 | 323 · 864 | 338 · 1.081 | não medido |

## Mudanças por arquivo (missões)
| Arquivo | O que mudou |
|---|---|
| `js/missoes/Missoes.js` | novo: motor, gravação, falhas, consequências, reputação |
| `js/missoes/Tipos.js`, `Objetos.js` | novos: 8 tipos de passo e objetos de cena |
| `js/missoes/dados.js`, `dados2.js` | novos: 5 principais, 5 secundárias, 3 desafios |
| `js/sandbox/Sandbox.js`, `HUD.js` | ligam o motor ao mundo, ao mapa e às vantagens |
| `js/ui/Kairos.js`, `js/main.js` | aba Missões no celular |
| `js/core/Opcoes.js` | opção de esconder o marcador |
| `js/data/codex.js`, `css/style.css` | ficha "Ler uma inscrição quebrada" e estilo da aba |

Fases anteriores: `performance.md`, `acessibilidade.md` e o histórico do git.

## Bibliotecas e assets
As missões não acrescentaram nenhum. A lista completa, com motivo e licença, está em `assets.md`.

## Missões
Lista e modelo para criar novas: `missoes.md`.

## Compilar e testar
| Plataforma | Como |
|---|---|
| Computador | `python3 -m http.server 8123` na raiz e abrir `http://localhost:8123` |
| Site | envio ao `main` aciona o GitHub Actions |
| Android | `android/gerar_apk.sh saida.apk` (ver `android.md`) |
| iPhone | pelo navegador; não há aplicativo |
| Testes | com o servidor ligado, `node tests/<nome>.js` |

## Testado
Por robô, no Chromium sem placa de vídeo: a história inteira, em trechos; os 13 trajetos de missão do início ao fim; em cada missão com mais de dois passos, falhar e guardar no meio; fechar e reabrir o jogo durante uma missão e depois dela (na do poço); save sem o campo de missões; mecânicas originais, física, toque, controle, opções e patrulhas.

Erros achados e corrigidos: falar com quem deu a missão depois de concluí-la travava; missões noturnas podiam terminar várias vezes seguidas, repetindo o prêmio e prendendo o jogador.

## Não testado
- FPS, calor e bateria em aparelho real. A meta de 60 FPS **não está comprovada**.
- Android, iPhone, controle físico e vibração reais; Safari e Firefox.
- Dificuldade, clareza e duração das missões com pessoas. O robô se teleporta e ignora os guardas.
- Leitura por historiador ou teólogo.
- Som direcional não foi feito.

## Próximos passos
1. Abrir o Medidor num celular de 3 GB, em Jerusalém e Roma, e ajustar a partir dos números.
2. Jogar as missões com duas ou três pessoas e acertar tempos e guardas.
3. Revisão das camadas bíblica e histórica por alguém da área.
