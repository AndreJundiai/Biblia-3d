// Capítulos dos Evangelhos montados com o motor de cenas.
import jerusalem from '../jerusalem.js';
import { cena, B, J, N, F, X, A, Q, mulher, homem, velho, moco, romano, POSE } from '../cenas.js';
import { tomb, colonnade, marketStall, steps, wall } from '../../world/Builders.js';
import { sheep } from '../common.js';

const ATO = 'Ato I — Os Evangelhos', M = { mestre: 1 };

export const herodes = cena({
  id: 'herodes', act: ATO, title: 'A fuga na noite', ref: 'Mateus 2', era: 'c. 6–4 a.C.', spawn: [-6, 34, Math.PI],
  env: { time: 0.02, fog: 0.005, fogColor: 0x1a2236, exposure: 1.75, clouds: 0.2 }, mood: { scale: 'phrygian', root: 110, density: 0.3, wind: 0.4 },
  chao: { seed: 5, alt: 9, planos: [[0, 0, 46]] },
  montar(ctx, k) {
    k.casas([[-24, 20], [-10, 16], [8, 18], [24, 16], [-28, 2], [-12, 0, 8, 6], [10, 2, 6, 8], [28, 0], [-22, -16], [-4, -18], [14, -16], [30, -18], [-14, -34], [6, -34]]);
    k.olivas(26, 0, 0, 200, 200, 4, (x, z) => Math.hypot(x, z) < 50); k.pedras(80, (x, z) => Math.hypot(x, z) < 46);
    k.lamp(8, k.world.heightAt(8, 22) + 2, 22.2, { intensity: 14 }); k.lamp(-9, k.world.heightAt(-9, 20) + 2, 20.2); k.fogo(-2, 8);
    const s = new k.THREE.Mesh(new k.THREE.SphereGeometry(1.6, 12, 10), new k.THREE.MeshBasicMaterial({ color: 0xfff2c8, fog: false })); s.position.set(20, 95, -60); k.world.add(s);
  },
  gente: [[6, 24, { robe: 0x6b5a7a, hood: 0xc9a24a, skin: 0x8d5a3b }, 2.4, 0, 0], [9.5, 25, { robe: 0x9c3b2b, hood: 0xe8dfc8, skin: 0x7a4d33 }, -2.6, 0, 0], [11, 23.5, { robe: 0x2f3e66, hood: 0xc9a24a, skin: 0xa87452, face: 'elder' }, -2, 0, 0], [-9, 21, homem(3), 0, 1, 1], [-24, 25, mulher(2), 0.4, 2, 2], [6, -29, velho(4), 0, 2, 2], [28, 5, mulher(6), 0, 2, 2]],
  passos: [
    { id: 'magos', x: 8, z: 25, obj: 'Fale com os viajantes do Oriente diante da casa iluminada', label: 'Falar com os magos', falas: [
      F('Mago', 'Vimos a estrela dele no Oriente e viemos adorá-lo. Em Jerusalém perguntamos pelo rei que nasceu, e a cidade inteira se perturbou.', 'Mt 2:1-3'),
      N('Entraram na casa, viram a criança com Maria, sua mãe, e se prostraram. Abriram os tesouros: ouro, incenso e mirra.', 'Mt 2:11'),
      F('Mago', 'Herodes pediu que voltássemos para contar onde o menino está. Mas fomos avisados em sonho. Iremos por outro caminho.', 'Mt 2:8,12'),
      A('Quantos são? Três presentes, mas o texto nunca diz quantos magos. E eu conheço o que vem agora. Queria não conhecer.')] },
    { id: 'jose', x: -9, z: 23.5, obj: 'Procure José, na casa ao lado', label: 'Falar com José', falas: [
      N('Um anjo do Senhor apareceu a José em sonho: "Levante-se, pegue o menino e a mãe dele e fuja para o Egito. Herodes vai procurar o menino para matá-lo."', 'Mt 2:13'),
      F('José', 'Vamos agora, enquanto está escuro. Não há tempo de explicar.', 'Mt 2:14'),
      N('E ele partiu de noite para o Egito. Assim se cumpriu: "Do Egito chamei o meu Filho."', 'Mt 2:14-15 · Os 11:1'),
      Q('A família some na estrada. Atrás dela, a vila dorme.', ['Acordar as outras casas.', 'amor'], ['Ter medo, e acordar as casas mesmo assim.', 'esperanca'], ['Orar em voz baixa, e bater na primeira porta.', 'fe'])] },
    { id: 'avisar', tipo: 'visitar', obj: 'Acorde as famílias com crianças pequenas', label: 'Bater à porta', antes: [A('Não posso mudar o que está escrito. Mas ninguém escreveu os nomes destas famílias. Estas eu posso ajudar.')], pontos: [
      { x: -24, z: 26.5, falas: [X('Tamar', 'Soldados? Do rei? O meu tem um ano. Vou enrolá-lo no manto. Já vou.')] },
      { x: 6, z: -27.5, falas: [X('Eliabe, avô', 'Eu vi o que esse rei fez com os próprios filhos. Acredito em você. Acorde, menina, pegue o bebê!')] },
      { x: 28, z: 6.5, falas: [X('Rute', 'Ir para onde? Tenho parentes no sul. Se você for na frente, eu vou.')] }] },
    { id: 'fuga', tipo: 'escoltar', ir: [-30, 28, 0], x: 34, z: -46, r: 5, obj: 'Leve as famílias para a estrada do sul sem que as patrulhas vejam. Agache com C', label: 'Despedir-se das famílias', grupo: [{ ...mulher(2), jar: 0 }, velho(4), mulher(6), moco(5)],
      patrulha: [[[-18, 10], [18, 10]], [[20, -8], [-30, -8]], [[-6, -26], [36, -26]]], som: { density: 0.7, wind: 0.6 }, falas: [
        X('Rute', 'Daqui eu conheço o caminho. Quem é você?'), A('Alguém que chegou tarde para quase tudo. Vão.'),
        N('Herodes mandou matar os meninos de até dois anos, em Belém e nos arredores. "Ouviu-se uma voz em Ramá: é Raquel que chora pelos filhos e não quer consolo."', 'Mt 2:16-18 · Jr 31:15'),
        A('Três famílias. Só três.'), N('Depois da morte de Herodes, José voltou e foi morar em Nazaré.', 'Mt 2:19-23')] },
  ],
});

export const jordao = cena({
  id: 'jordao', act: ATO, title: 'A voz no deserto', ref: 'Mateus 3–4 · Marcos 1 · Lucas 3–4', era: 'c. 28–29 d.C.', spawn: [-62, 6, Math.PI / 2],
  env: { time: 0.38, fog: 0.003, fogColor: 0xe6d2a4 }, mood: { wind: 0.4, waves: 0.35, crowd: 0.3 },
  chao: { agua: 0, cor: 0x4a6a55, pal: 'desert', fn: (x, z) => { const r = Math.sin(z * 0.03) * 10, d = Math.abs(x - r), m = Math.max(0, d - 26); let h = d < 9 ? -1.9 : d < 26 ? -1.9 + (d - 9) * 0.21 : 1.7; h += m * 0.09 + Math.max(0, Math.sin(x * 0.05 + 1) * Math.cos(z * 0.045)) * Math.min(12, m * 0.25); const q = Math.hypot(x - 130, z + 90); h += Math.max(0, 1 - q / 45) * 26; return h; } },
  montar(ctx, k) {
    k.palmas([[-22, -30], [-24, 22], [25, -20], [22, 36], [-26, 44], [27, 10], [-20, -52], [24, -60]]); k.pedras(170, (x, z) => Math.abs(x - Math.sin(z * 0.03) * 10) < 24, 'rock');
    k.capim(9000, -20, 0, 18, 320, () => false, { color: 0x4f6a2c, tip: 0xa8b058 }); k.capim(9000, 22, 0, 18, 320, () => false, { color: 0x4f6a2c, tip: 0xa8b058 });
    k.povo = k.multidao(60, -20, 4, 22, 50); if (k.i() < 3) k.rodear(k.povo, -9, 4, 6, 16, Math.PI, -Math.PI / 2);
    k.prop('pedra', 70, -30); k.prop('pedra', 74, -33);
  },
  gente: [[-10.5, 4, { robe: 0x7a5a38, hood: null, skin: 0x8d5a3b, hand: 1, pose: POSE.POINT }, -1.6, 0, 1], [-10.5, 4, { robe: 0x7a5a38, hood: null, skin: 0x8d5a3b }, 1.2, 2, 2], [-8.8, 5, M, -1.9, 2, 2], [-22, 16, homem(2), 1.5, 1, 1], [-24, -6, { ...homem(8), hood: 0xc9a24a }, 1.5, 1, 1], [-20, -16, romano, 1.2, 1, 1], [76, -34, M, -2, 3, 3]],
  passos: [
    { id: 'joao', x: -12.5, z: 4, obj: 'Siga até o rio e ouça João Batista', label: 'Ouvir João', falas: [
      B('João Batista', 'Arrependam-se, porque o Reino dos céus está próximo.', 'Mt 3:2'),
      N('Ele usava roupa de pelos de camelo e cinto de couro, e comia gafanhotos e mel silvestre.', 'Mt 3:4'),
      B('João Batista', 'Eu sou a voz do que clama no deserto: preparem o caminho do Senhor.', 'Jo 1:23 · Is 40:3'),
      B('João Batista', 'Produzam fruto que mostre arrependimento. E não digam a si mesmos: "Abraão é nosso pai."', 'Lc 3:8')] },
    { id: 'povo', tipo: 'visitar', obj: 'Ouça o que cada grupo pergunta a João', label: 'Ouvir', pontos: [
      { x: -22, z: 17.6, falas: [F('Homem do povo', 'Perguntei: "Que devemos fazer?" Ele disse que quem tem duas túnicas reparta com quem não tem.', 'Lc 3:10-11'), Q('Ele olha para a capa que você leva a mais.', ['Dar a capa.', 'amor'], ['Dizer a verdade: "Estou com medo do frio."', 'fe', [X('Homem do povo', 'Eu também. Dividimos a fogueira, então.')]])] },
      { x: -24, z: -4.4, falas: [F('Cobrador de impostos', 'A nós ele disse: não cobrem mais do que foi estipulado. Só isso. Só isso, e eu perco metade do que ganho.', 'Lc 3:12-13')] },
      { x: -20, z: -14.4, falas: [F('Soldado', 'Ele nos disse para não extorquir nem acusar ninguém falsamente, e nos contentar com o soldo.', 'Lc 3:14')] }],
      depois: [B('João Batista', 'Eu batizo com água. Mas vem alguém mais poderoso do que eu, e não sou digno de desatar as correias das sandálias dele.', 'Lc 3:16')] },
    { id: 'batismo', x: -13, z: 6, obj: 'Volte à margem. Alguém entrou na água', label: 'Assistir da margem', ao: (ctx, k) => k.rodear(k.povo, -9, 4, 8, 18, Math.PI, -Math.PI / 2), falas: [
      B('João Batista', 'Eu é que preciso ser batizado por ti, e tu vens a mim?', 'Mt 3:14'), J('Deixe assim por enquanto; convém cumprirmos toda a justiça.', 'Mt 3:15'),
      N('Assim que Jesus saiu da água, o céu se abriu, e o Espírito de Deus desceu como pomba sobre ele.', 'Mt 3:16'),
      B('Voz do céu', 'Este é o meu Filho amado, em quem me agrado.', 'Mt 3:17'), A('Não há barulho nenhum. Só a água pingando das mãos dele.')],
      fim: async (ctx, k) => { const b = ctx.beam(0xfff6e0, { radius: 5, height: 160, opacity: 0.4 }); b.position.set(-8.8, 0, 5); ctx.audio.chord([0, 4, 7, 11, 14], 0.22); await k.wait(1600); } },
    { id: 'deserto', tipo: 'visitar', ir: [52, -14, 2.2], env: { time: 0.66, exposure: 1.45 }, som: { crowd: 0, wind: 0.9, waves: 0 }, obj: 'Leia no KAIROS o que o deserto guarda. Suba a encosta', label: 'Ler o registro', antes: [
      N('Jesus foi levado pelo Espírito ao deserto, para ser tentado pelo diabo. Jejuou quarenta dias e quarenta noites.', 'Mt 4:1-2'), A('Ninguém viu isto. Se está escrito, é porque ele contou. Fico longe, e leio.')], pontos: [
      { x: 71, z: -29, falas: [B('O tentador', 'Se és o Filho de Deus, manda que estas pedras virem pães.', 'Mt 4:3'), J('Está escrito: nem só de pão viverá o homem, mas de toda palavra que vem da boca de Deus.', 'Mt 4:4 · Dt 8:3')] },
      { x: 104, z: -62, falas: [B('O tentador', 'Joga-te daqui: está escrito que os anjos te sustentarão.', 'Mt 4:5-6 · Sl 91:11-12'), J('Também está escrito: não ponha à prova o Senhor, seu Deus.', 'Mt 4:7 · Dt 6:16'), A('Até a Escritura pode ser usada contra o que a Escritura diz. O contexto decide.')] },
      { x: 128, z: -86, falas: [B('O tentador', 'Tudo isto te darei, se te prostrares e me adorares.', 'Mt 4:8-9'), J('Retire-se, Satanás! Está escrito: adore o Senhor, seu Deus, e sirva somente a ele.', 'Mt 4:10 · Dt 6:13')] }],
      depois: [N('Então o diabo o deixou, e anjos vieram e o serviram.', 'Mt 4:11'), Q('O vento bate. Você pensa nas suas próprias pedras, telhados e montanhas.', ['"Eu teria cedido na primeira."', 'fe'], ['"Ele venceu onde Adão e Israel caíram."', 'fe'], ['"Não estou sozinho quando sou tentado." (Hb 4:15)', 'esperanca']), N('João foi preso, e Jesus voltou para a Galileia.', 'Mt 4:12')] },
  ],
});

export const cafarnaum = cena({
  id: 'cafarnaum', act: ATO, title: 'Perdão em Cafarnaum', ref: 'Mateus 5–9 · Marcos 2', era: 'c. 28–30 d.C.', spawn: [-34, 6, Math.PI / 2],
  env: { time: 0.36, fogColor: 0xcfd8d8 }, mood: { crowd: 0.5, waves: 0.4 },
  chao: { agua: 0, pal: 'galilee', fn: (x, z) => 2.2 - Math.max(0, x - 34) * 0.16 + Math.max(0, -x - 40) * 0.08 },
  montar(ctx, k) {
    k.casas([[-26, -10], [-14, -10], [10, -12, 9, 8], [22, -12], [-26, 16], [-12, 18], [2, 18], [16, 18], [-40, -8], [-40, 16], [-6, -26], [8, -28], [22, -28]], 'basalt'); k.palmas([[30, 6], [31, -20], [28, 26]]); k.olivas(24, -90, 0, 90, 200, 6);
    marketStall(k.world, 26, 6, 1.57, 2); marketStall(k.world, 26, 12, 1.57, 4); k.prop('mesa', 24, -2, 1.57);
    k.povo = k.multidao(70, 6, 3, 40, 18); if (k.i() === 0) k.rodear(k.povo, 10, -6, 2.5, 9, Math.PI, 0); k.capim(9000, -90, 0, 90, 220, () => false);
    for (let i = 0; i < 4; i++) k.prop('jarro', 5 + i * 0.8, -7.4);
  },
  gente: [[-22, 4, homem(1), 1.5, 0, 0], [-22, 6, homem(4), 1.5, 0, 0], [-19.5, 4, homem(7), 1.5, 0, 0], [-19.5, 6, moco(9), 1.5, 0, 0], [10, -6.8, M, 0, 0, 1], [24, -3, { robe: 0x7a8456, hood: 0xc9a24a, skin: 0x9e6b47, pose: POSE.SIT }, 1.57, 0, 1], [22, -0.8, { robe: 0x7a8456, hood: 0xc9a24a, skin: 0x9e6b47 }, -0.4, 2, 2], [-12, 12, homem(5), 3.1, 3, 3], [2, 12, velho(2), 3.1, 3, 3], [-26, -4, mulher(3), 0, 3, 3], [0, 8, { ...homem(10), hood: 0xe8dfc8 }, 2, 1, 2]],
  passos: [
    { id: 'maca', x: -20.8, z: 7.6, obj: 'Ajude os quatro amigos com a maca', label: 'Oferecer ajuda', falas: [
      F('Amigo do paralítico', 'Ele não anda. A casa está tão cheia que nem na porta se chega. Vamos pelo telhado!', 'Mc 2:2-4'), A('Pelo telhado. Aprendi esta história com um flanelógrafo. É bem mais alto do que parecia.')] },
    { id: 'telhado', x: 12.5, z: -4.5, obj: 'Vá até a casa cheia e veja o telhado se abrir', label: 'Espiar pela janela', falas: [
      N('Abriram o telhado acima de Jesus e baixaram a maca em que o paralítico estava deitado.', 'Mc 2:4'), J('Filho, os seus pecados estão perdoados.', 'Mc 2:5'),
      B('Mestres da lei', '(pensando) Por que ele fala assim? Quem pode perdoar pecados, senão Deus?', 'Mc 2:6-7'),
      J('Que é mais fácil dizer: "Os seus pecados estão perdoados" ou "Levante-se e ande"?', 'Mc 2:9'), J('Para que saibam que o Filho do homem tem autoridade para perdoar pecados: levante-se, pegue a maca e vá para casa.', 'Mc 2:10-11'),
      N('Ele se levantou, pegou a maca e saiu à vista de todos.', 'Mc 2:12'), A('A pergunta deles estava certa. Quem pode perdoar pecados, senão Deus? Só a conclusão é que faltou.')] },
    { id: 'mateus', tipo: 'seguir', lider: M, rota: [[10, -5], [12, 1], [21.5, 1]], obj: 'Siga Jesus até a coletoria, perto do cais', label: 'Aproximar-se da coletoria', ao: (ctx, k) => k.povo.wander(), falas: [
      J('Siga-me.', 'Mt 9:9'), N('Mateus se levantou e o seguiu. Depois, em casa, muitos cobradores de impostos e pecadores vieram comer com Jesus.', 'Mt 9:9-10'),
      B('Fariseus', 'Por que o mestre de vocês come com essa gente?', 'Mt 9:11'), J('Não são os que têm saúde que precisam de médico, mas os doentes. Aprendam o que significa: "Quero misericórdia, e não sacrifícios."', 'Mt 9:12-13 · Os 6:6'),
      Q('Há um lugar vago à mesa, ao lado de um homem que a vila odeia.', ['Sentar ao lado dele.', 'amor'], ['Sentar, sem jeito, sem saber o que dizer.', 'esperanca'], ['Ficar de pé e perguntar a si mesmo por quê.', 'fe'])] },
    { id: 'dilemas', tipo: 'visitar', obj: 'Três vizinhos ouviram o Sermão e não sabem o que fazer com ele', label: 'Conversar', pontos: [
      { x: -12, z: 10.4, falas: [X('Dã, pedreiro', 'Meu irmão me enganou na herança. Ouvi: "vá primeiro se reconciliar". Mas ele é que está errado!'), Q('O que você diz?', ['"O texto manda você ir, mesmo assim." (Mt 5:23-24)', 'fe', [X('Dã', 'Era o que eu temia. Vou hoje. Não prometo sorrir.')]], ['"Vá com alguém junto, e diga a verdade sem gritar."', 'amor', [X('Dã', 'Isso eu consigo. Você vem?')]], ['"Espere ele pedir perdão."', null, [X('Dã', 'É o que faço há seis anos. Não funcionou.')]])] },
      { x: 2, z: 10.4, falas: [X('Hananias, ancião', 'Bem-aventurados os pobres de espírito… Guardei a Lei a vida toda. Isso não conta?'), Q('O que você diz?', ['"Acho que ele fala de quem chega de mãos vazias." (Mt 5:3)', 'fe', [X('Hananias', 'Mãos vazias. Na minha idade, isso assusta. E alivia.')]], ['"Conta, mas não compra."', 'fe', [X('Hananias', 'Hum. Como um filho que ajuda o pai. Não é aluguel.')]], ['"Não sei. Também tenho essa dúvida."', 'amor', [X('Hananias', 'Então sente aqui. Duas dúvidas conversam melhor.')]])] },
      { x: -26, z: -2.4, falas: [X('Lia, viúva', 'Não se preocupem com o amanhã. Bonito. Amanhã eu não tenho farinha.'), Q('O que você faz?', ['Dividir com ela o que você tem.', 'amor', [X('Lia', 'Então foi assim que ele respondeu hoje. Pela sua mão.')]], ['Levá-la até a vizinha que assa pão.', 'amor', [X('Lia', 'Moro aqui há vinte anos e nunca bati naquela porta.')]], ['Citar o versículo de novo.', null, [X('Lia', 'Eu ouvi da primeira vez, moço.')]])] }],
      depois: [A('Explicar o Sermão é fácil. O difícil começa na porta do vizinho.')] },
  ],
});

export const paes = cena({
  id: 'paes', act: ATO, title: 'Cinco pães, dois peixes', ref: 'Marcos 6:30-44 · João 6', era: 'c. 29 d.C., perto da Páscoa', spawn: [-40, 44, 2.6],
  env: { time: 0.68, exposure: 1.4, fogColor: 0xe6cfa6 }, mood: { crowd: 0.9, waves: 0.3, scale: 'lydian' },
  chao: { agua: 0, pal: 'galilee', fn: (x, z) => { const s = Math.max(-6, (62 - z) * 0.12); return Math.min(18, s + 0.6 + Math.sin(x * 0.03) * Math.min(1.5, Math.max(0, 40 - z) * 0.03)); } },
  montar(ctx, k) { k.capim(32000, 0, -20, 220, 150, () => false, { color: 0x4a7028, tip: 0xa4bc58 }); k.olivas(30, 0, -70, 260, 90, 8); k.povo = [[-24, 0], [2, -8], [26, 2], [-10, 22], [20, 24]].map(([x, z], i) => { const c = k.multidao(34, x, z, 14, 12, { seed: 60 + i }); k.rodear(c, x, z, 3, 8); return c; }); k.world.onUpdate(() => { if (k.i() > 0) for (const c of k.povo) c.kneel(); }); },
  gente: [[0, 8, M, 0.4, 0, 3], [3, 9.5, homem(2), -1.2, 0, 3], [-3, 9, homem(6), 1.2, 0, 3], [-30, 36, moco(1), 1, 0, 0]],
  passos: [
    { id: 'menino', x: -30, z: 34.4, obj: 'Fale com o menino que trouxe comida', label: 'Falar com o menino', falas: [X('Menino', 'São cinco pães de cevada e dois peixes. Minha mãe fez. Você acha que ele quer?'), Q('O que você responde?', ['"Leve para ele. Eu vou com você."', 'esperanca'], ['"É pouco. Mas é seu; você decide."', 'fe'])] },
    { id: 'entrega', x: 0, z: 11, r: 4, obj: 'Leve o menino até Jesus e os discípulos', label: 'Aproximar-se', falas: [
      B('Filipe', 'Duzentos denários não comprariam pão bastante para cada um receber um pedaço!', 'Jo 6:7'), B('André, irmão de Pedro', 'Aqui está um rapaz com cinco pães de cevada e dois peixes. Mas o que é isto para tanta gente?', 'Jo 6:8-9'), A('Meu xará fez a pergunta que eu faria.'),
      J('Mandem o povo sentar.', 'Jo 6:10'), N('Tomou os pães, deu graças e os repartiu; fez o mesmo com os peixes.', 'Jo 6:11')] },
    { id: 'servir', tipo: 'visitar', obj: 'Leve pão aos grupos sentados na grama', label: 'Repartir o pão', pontos: [
      { x: -20, z: 3.6, falas: [X('Avó', 'Dê primeiro às crianças. Ué. Continua cheio, o seu cesto.')] }, { x: 2, z: -3.6, falas: [X('Pescador', 'Eu contei. Eram cinco. Eu contei!')] }, { x: 21.5, z: 5, falas: [X('Tecelã', 'Meu avô contava do maná, no deserto. Eu achava que era história de velho.')] }, { x: -8, z: 18, falas: [X('Rapaz', 'Vamos fazê-lo rei! Ninguém mais passa fome!'), A('Não é para isso que ele veio.')] }, { x: 17, z: 20, falas: [X('Mulher', 'Você não comeu nada, moço. Tome a metade do meu.')] }] },
    { id: 'cestos', tipo: 'visitar', some: 1, obj: 'Recolha os doze cestos que sobraram', label: 'Recolher o cesto', antes: [J('Recolham os pedaços que sobraram. Que nada se perca.', 'Jo 6:12')], pontos: [[-30, 6], [-22, -8], [-16, 8], [-4, -14], [9, -12], [8, -2], [19, -4], [33, 6], [28, 12], [12, 27], [-4, 27], [-17, 25]].map(([x, z], i) => ({ x, z, peca: 'cesto', aviso: `${i + 1}º cesto` })),
      depois: [N('Encheram doze cestos. Os que comeram eram cerca de cinco mil homens.', 'Jo 6:10,13'), N('Sabendo que queriam proclamá-lo rei à força, Jesus se retirou sozinho para o monte.', 'Jo 6:15'),
        N('No dia seguinte, muitos o procuraram do outro lado do lago.', 'Jo 6:24-25'), J('Vocês me procuram porque comeram e ficaram satisfeitos. Eu sou o pão da vida. Quem vem a mim nunca terá fome.', 'Jo 6:26,35'), N('Muitos acharam o ensino duro e foram embora. Pedro ficou.', 'Jo 6:60-68'), B('Simão Pedro', 'Senhor, para quem iremos? Tu tens as palavras de vida eterna.', 'Jo 6:68')] },
  ],
});

export const betania = cena({
  id: 'betania', act: ATO, title: 'Lázaro', ref: 'João 11', era: 'c. 30 d.C., semanas antes da Páscoa', spawn: [-52, 14, 1.6],
  env: { time: 0.6, exposure: 1.25, fogColor: 0xd8c8a8 }, mood: { scale: 'phrygian', density: 0.35, crowd: 0.2, root: 110 },
  chao: { seed: 9, alt: 10, planos: [[-10, 4, 30], [30, -16, 16]] },
  montar(ctx, k) {
    k.casas([[-22, -6], [-8, -8, 9, 7], [6, -10], [-24, 20], [-8, 22], [8, 20], [-38, -2]]); k.olivas(44, 0, 0, 220, 220, 12, (x, z) => Math.hypot(x + 10, z - 4) < 34 || Math.hypot(x - 30, z + 16) < 14); k.pedras(70, (x, z) => Math.hypot(x, z) < 48);
    k.t = tomb(k.world, 30, -22, 0); k.t.group.children[0].material = k.m.limestoneWarm;
    // morro de pedra em volta da gruta
    [[24, -22, 4, 1.6], [36.4, -22, 4.2, 1.8], [30, -26, 5, 2.4], [27, -23.4, 3.4, 5], [33.4, -23.4, 3.6, 4.8], [20, -25, 3.4, 0.8], [40.4, -25, 3.6, 1]].forEach(([x, z, r, y], i) => { const o = new k.THREE.Mesh(new k.THREE.DodecahedronGeometry(r, 1), k.m.rock); o.position.set(x, k.world.heightAt(30, -22) + y, z - 0.6); o.rotation.set(i, i * 2, i * 0.7); o.castShadow = o.receiveShadow = true; k.world.add(o); k.world.addCircleCollider(x, z - 0.6, r * 0.8); }); k.povo = k.multidao(22, 14, -6, 20, 12); k.rodear(k.povo, 28, -10, 4, 10, Math.PI, 0);
  },
  gente: [[-40, 14, { robe: 0x2f3e66, hood: 0xe8dfc8, face: 'woman', skin: 0x9e6b47 }, -1.6, 0, 0], [-8, -2.5, { robe: 0x7a8456, hood: 0xb59a72, face: 'woman', skin: 0xa87452, pose: POSE.SIT_GROUND }, 0, 0, 1], [26, -12, M, 2.6, 2, 9], [24, -10, { robe: 0x2f3e66, hood: 0xe8dfc8, face: 'woman', skin: 0x9e6b47 }, 2.6, 2, 9], [22, -12, { robe: 0x7a8456, hood: 0xb59a72, face: 'woman', skin: 0xa87452 }, 2.2, 2, 9], [31.6, -17.4, { robe: 0xf4efe4, hood: 0xf4efe4, skin: 0xa87452 }, 0, 3, 3]],
  passos: [
    { id: 'marta', x: -42, z: 14, obj: 'Fale com a mulher que espera na entrada da vila', label: 'Falar com Marta', falas: [
      F('Marta', 'Meu irmão morreu há quatro dias. Mandamos avisar o Mestre que ele estava doente. E ele demorou.', 'Jo 11:3-6,17'), B('Marta', 'Senhor, se estivesses aqui, meu irmão não teria morrido.', 'Jo 11:21'), J('O seu irmão vai ressuscitar.', 'Jo 11:23'), B('Marta', 'Eu sei que ele vai ressuscitar na ressurreição, no último dia.', 'Jo 11:24'),
      J('Eu sou a ressurreição e a vida. Quem crê em mim, ainda que morra, viverá. Você crê nisso?', 'Jo 11:25-26'), B('Marta', 'Sim, Senhor. Eu creio que tu és o Cristo, o Filho de Deus.', 'Jo 11:27')] },
    { id: 'maria', x: -8, z: -0.8, obj: 'Maria ficou em casa. Fique um pouco com ela', label: 'Sentar-se com Maria', falas: [Q('Ela chora sem levantar a cabeça. A sala está cheia de gente que fala demais.', ['Sentar ao lado dela, sem dizer nada.', 'amor'], ['Buscar água para ela.', 'amor'], ['Explicar que tudo vai terminar bem.', null, [X('Maria', '(Ela não responde. Uma vizinha faz sinal para você se calar.)')]]), F('Vizinha', 'Maria! O Mestre está aqui e chama você.', 'Jo 11:28'), N('Ela se levantou depressa e foi ao encontro dele.', 'Jo 11:29')] },
    { id: 'pedra', x: 30, z: -15.5, obj: 'Acompanhe todos até o túmulo', label: 'Ajudar a tirar a pedra', falas: [N('Jesus chorou.', 'Jo 11:35'), B('Alguns dos presentes', 'Vejam como ele o amava!', 'Jo 11:36'), A('Ele sabe o que vai fazer daqui a cinco minutos. E chora assim mesmo.'), J('Tirem a pedra.', 'Jo 11:39'), B('Marta', 'Senhor, já cheira mal. São quatro dias.', 'Jo 11:39'), J('Eu não lhe disse que, se você cresse, veria a glória de Deus?', 'Jo 11:40')],
      fim: async (ctx, k) => { ctx.audio.rumble(2); for (let i = 0; i < 40; i++) { k.t.stone.position.x += 0.06; await k.wait(30); } } },
    { id: 'saia', x: 29, z: -13.5, obj: 'Espere diante do túmulo aberto', label: 'Olhar para a entrada', falas: [J('Pai, eu te agradeço porque me ouviste.', 'Jo 11:41'), J('Lázaro, venha para fora!', 'Jo 11:43'), N('O morto saiu, com as mãos e os pés enfaixados e o rosto envolto num pano.', 'Jo 11:44'), J('Tirem as faixas dele e deixem-no ir.', 'Jo 11:44'),
      Q('As faixas estão presas. Alguém precisa ajudar.', ['Ajudar com as mãos tremendo.', 'esperanca'], ['Deixar que as irmãs façam isso.', 'amor'], ['Cair de joelhos.', 'fe']), N('Muitos creram. Outros foram contar aos fariseus, e desde aquele dia o conselho planejou matá-lo.', 'Jo 11:45-53'), A('O sinal da vida é o que assina a sentença dele.')] },
  ],
});

export const jerico = cena({
  id: 'jerico', act: ATO, title: 'O caminho por Jericó', ref: 'Lucas 10; 15; 18:35–19:10', era: 'c. 30 d.C.', spawn: [-86, 4, Math.PI / 2],
  env: { time: 0.42, fogColor: 0xe8d4a0 }, mood: { crowd: 0.7 }, chao: { pal: 'desert', seed: 14, alt: 8, fn: undefined, planos: [[-80, 2, 14], [-50, 2, 14], [-20, 2, 22], [15, 2, 30], [50, 2, 26]] },
  montar(ctx, k) {
    k.estrada(-95, 2, 70, 2, 6); k.rua(-14, 56, 2, 16, 'mud'); k.palmas([[-34, 10], [-30, -8], [-40, -6], [-26, 13], [66, 10], [68, -8], [-46, 12]]); k.pedras(110, (x, z) => Math.abs(z - 2) < 20 && x > -100 && x < 75);
    const g = k.arv = new k.THREE.Group(), t = new k.THREE.Mesh(new k.THREE.CylinderGeometry(0.5, 0.8, 3.4, 9), k.m.bark); t.position.y = 1.7; t.castShadow = true; g.add(t); for (let i = 0; i < 9; i++) { const b = new k.THREE.Mesh(new k.THREE.IcosahedronGeometry(1.8, 1), k.m.leaf); b.position.set(Math.sin(i * 0.7) * 2.6, 4.2 + (i % 3) * 0.9, Math.cos(i * 0.7) * 2.6); b.castShadow = true; g.add(b); } g.position.set(26, k.world.heightAt(26, 7), 7); k.world.add(g); k.world.addCircleCollider(26, 7, 0.9);
    k.povo = k.multidao(80, 14, 2, 50, 12); if (k.i() === 2) k.rodear(k.povo, 22, 2, 4, 12);
  },
  gente: [[-22, 7.5, { ...homem(7), hood: 0x8a6a48, pose: POSE.SIT_GROUND }, 3.1, 0, 0], [-20, 1, M, -0.6, 0, 0], [-50, 6, velho(3), 3, 1, 1], [-58, -3, homem(5), 0, 1, 1], [26.5, 6, { robe: 0x6b2a5a, hood: 0xc9a24a, skin: 0xa87452, y: 5.1, pose: POSE.SIT_GROUND, scale: 0.86 }, 3.6, 2, 2], [23, 3, M, 0.7, 2, 2], [40, -1, { robe: 0x6b2a5a, hood: 0xc9a24a, skin: 0xa87452, scale: 0.86 }, 0, 3, 3], [38, 5, mulher(4), 3.1, 3, 3], [49, 4.5, homem(9), 3.1, 3, 3], [55, -1, velho(8), 0, 3, 3]],
  passos: [
    { id: 'cego', x: -22, z: 5.4, obj: 'Alguém grita na entrada da cidade. Siga a estrada', label: 'Aproximar-se do cego', falas: [B('Cego à beira do caminho', 'Jesus, Filho de Davi, tem misericórdia de mim!', 'Lc 18:38'), N('Os que iam à frente o repreendiam para que se calasse, mas ele gritava ainda mais.', 'Lc 18:39'), J('O que você quer que eu lhe faça?', 'Lc 18:41'), B('Cego à beira do caminho', 'Senhor, que eu volte a ver.', 'Lc 18:41'), J('Recupere a visão. A sua fé o salvou.', 'Lc 18:42'), A('Marcos dá o nome dele: Bartimeu. Quem não via era o único que sabia quem estava passando.')] },
    { id: 'parabolas', tipo: 'visitar', obj: 'Dois homens discutem histórias que ouviram dele', label: 'Ouvir a parábola', pontos: [
      { x: -50, z: 4.3, falas: [F('Velho viajante', 'Um homem descia esta mesma estrada e caiu na mão de ladrões. Passou um sacerdote. Passou um levita. Quem parou foi um samaritano.', 'Lc 10:30-35'), F('Velho viajante', 'E ele perguntou: qual dos três foi o próximo do homem?', 'Lc 10:36'), Q('O que a história responde?', ['"O que teve misericórdia. A pergunta virou: de quem eu me torno próximo?"', 'fe', [F('Velho viajante', '"Vá e faça o mesmo." Foi o que ele disse. Eu nunca gostei de samaritanos.', 'Lc 10:37')]], ['"Que cada detalhe tem um código: o vinho, o azeite, as moedas."', null, [X('Velho viajante', 'Hum. Ele só perguntou quem foi o próximo.')]])] },
      { x: -58, z: -1.3, falas: [F('Homem do campo', 'Um pai tinha dois filhos. O mais novo gastou a herança longe e voltou com fome. O pai correu até ele.', 'Lc 15:11-24'), F('Homem do campo', 'Mas o mais velho ficou do lado de fora da festa, com raiva. E a história acaba sem dizer se ele entrou!', 'Lc 15:25-32'), Q('Para quem ele contou isso?', ['"Para quem reclamava que ele comia com pecadores." (Lc 15:1-2)', 'fe', [X('Homem do campo', 'Então o final ficou aberto de propósito. Quem tem de responder é o irmão mais velho.')]], ['"Para os filhos que fogem."', 'amor', [X('Homem do campo', 'Também. Mas quem estava ouvindo de cara feia eram os outros.')]])] }] },
    { id: 'zaqueu', x: 22, z: 5, r: 4, obj: 'A multidão parou debaixo de uma árvore, dentro de Jericó', label: 'Olhar para cima', ao: (ctx, k) => k.rodear(k.povo, 22, 2, 4, 12), falas: [N('Zaqueu, chefe dos cobradores de impostos e rico, era baixo. Correu e subiu numa figueira brava para ver Jesus.', 'Lc 19:2-4'), J('Zaqueu, desça depressa. Hoje preciso ficar na sua casa.', 'Lc 19:5'), B('Multidão', 'Ele foi se hospedar na casa de um pecador!', 'Lc 19:7'), B('Zaqueu', 'Senhor, dou metade dos meus bens aos pobres. E, se enganei alguém, devolvo quatro vezes mais.', 'Lc 19:8'), J('Hoje houve salvação nesta casa. O Filho do homem veio buscar e salvar o que estava perdido.', 'Lc 19:9-10'), A('Primeiro ele entrou na casa. Depois Zaqueu abriu o cofre. Nessa ordem.')] },
    { id: 'devolver', tipo: 'visitar', obj: 'Ajude Zaqueu a devolver o que tomou', label: 'Devolver as moedas', antes: [X('Zaqueu', 'Tenho a lista. Você sabe ler? Leve estas bolsas. Se for eu, ninguém abre a porta.')], ao: (ctx, k) => k.povo.wander(), pontos: [
      { x: 38, z: 3.4, falas: [X('Joana', 'Quatro vezes? Do Zaqueu? É alguma armadilha?'), Q('O que você diz?', ['"Conte as moedas. É verdade."', 'fe'], ['"Ele mudou. Também estou espantado."', 'esperanca'])] }, { x: 49, z: 3, falas: [X('Curtidor', 'Dinheiro devolve a oficina. Não devolve o ano que passei fora.'), A('Não. Mas é um começo.')] }, { x: 55, z: 0.6, falas: [X('Avô', 'Diga a ele que venha jantar. Se tiver coragem.')] }], depois: [N('Dali, Jesus seguiu adiante, subindo para Jerusalém.', 'Lc 19:28')] },
  ],
});

export const paixao = cena({
  id: 'paixao', act: ATO, title: 'A noite da entrega', ref: 'Mateus 26–27 · Marcos 14–15 · Lucas 22–23 · João 13–19', era: 'Páscoa, c. 30 ou 33 d.C.', spawn: [-84, 14, Math.PI],
  env: { time: 0.95, fog: 0.005, fogColor: 0x1a2030, exposure: 1.8, clouds: 0.3 }, mood: { scale: 'phrygian', root: 98, density: 0.3, wind: 0.2, crowd: 0 },
  chao: { seed: 17, alt: 7, planos: [[-80, 4, 26], [-10, -20, 26, 3], [50, 10, 26], [120, 0, 34]] },
  montar(ctx, k) {
    // Cenáculo
    k.sala(-84, 0, 14, 11, 3.8); k.caixa(-84, k.world.heightAt(-84, 0), -1.5, 7, 0.45, 1.6, 'wood'); k.casas([[-100, 4], [-68, 2], [-100, 18], [-66, 18]]);
    for (let i = 0; i < 5; i++) k.prop('jarro', -90 + i * 0.7, 3.6);
    // Getsêmani
    k.olivas(34, -10, -20, 60, 54, 21, (x, z) => Math.hypot(x + 10, z + 22) < 7 || Math.hypot(x + 10, z - 4) < 7); k.pedras(40, (x, z) => Math.hypot(x + 10, z + 20) > 40 || Math.hypot(x + 10, z + 22) < 6);
    // Pátio do sumo sacerdote
    k.casas([[34, 26], [66, 26], [34, -6], [66, -6]]); wall(k.world, 40, -4, 60, -4, { h: 5 }); wall(k.world, 40, -4, 40, 22, { h: 5 }); wall(k.world, 60, -4, 60, 22, { h: 5 }); k.fogo(50, 9); k.lamp(50, k.world.heightAt(50, -2) + 2.4, -2.8, { intensity: 14 });
    // Pretório
    steps(k.world, 120, -8, { w: 22, count: 5 }); k.caixa(120, k.world.heightAt(120, -18), -18, 26, 1.7, 14, 'limestone'); k.caixa(120, k.world.heightAt(120, -28), -30, 34, 11, 8, 'marble'); colonnade(k.world, 108, -24.5, 132, -24.5, { count: 7, h: 7 }); k.prop('trono', 120, -17, 0, k.world.heightAt(120, -18) + 1.7);
    k.povo = k.multidao(90, 120, 10, 34, 18); k.rodear(k.povo, 120, -4, 6, 20, Math.PI * 0.9, 0);
  },
  gente: [[-84, -3.2, { ...M }, 0, 0, 1], ...[-3, -2, -1, 1, 2, 3].map((q, i) => [-84 + q * 1.15, -3.3, { ...homem(i + 2), pose: POSE.SIT_GROUND }, 0, 0, 1]), ...[-2.5, -1.2, 1.2, 2.5].map((q, i) => [-84 + q, 0.5, { ...homem(i + 8), pose: POSE.SIT_GROUND }, Math.PI, 0, 1]), [-79, 2.6, { ...homem(12), robe: 0x5a3a2a }, -2, 0, 0], [-90, 7, mulher(1), 2.4, 0, 0],
    [-10, -26, { ...M, pose: POSE.KNEEL }, 0, 2, 2], [-13, -16, { ...homem(3), pose: POSE.SIT_GROUND }, 0.4, 2, 2], [-9, -15, { ...homem(5), pose: POSE.SIT_GROUND }, -0.4, 2, 2], [-6, -16, { ...moco(6), pose: POSE.SIT_GROUND }, -1, 2, 2],
    [47.6, 9, { robe: 0x7a8456, skin: 0x8d5a3b, hood: 0xb59a72, pose: POSE.SIT_GROUND }, 1.5, 4, 4], [52, 10.5, mulher(7), -2, 4, 4], [50.5, 11.4, romano, 3.1, 4, 4], [51.8, 7, homem(9), -1, 4, 4], [118.6, -15, { robe: 0xf4efe4, hood: null, skin: 0xc29470, y: 3.7 }, 0, 5, 5], [122.5, -14.4, { ...M, y: 3.7 }, 0, 5, 5], [125, -14, { ...romano, y: 3.7 }, 0, 5, 5], [115, -14, { ...romano, y: 3.7 }, 0, 5, 5]],
  passos: [
    { id: 'lavapes', x: -89, z: 5.6, obj: 'Uma mulher pede ajuda com a água, na porta da casa', label: 'Levar a água', falas: [X('Dona da casa', 'São treze para a Páscoa. Leve esta bacia para dentro e saia. A noite é deles.'), N('Jesus se levantou da mesa, amarrou uma toalha na cintura e começou a lavar os pés dos discípulos.', 'Jo 13:4-5'), B('Pedro', 'Senhor, tu vais lavar os meus pés?', 'Jo 13:6'), J('Se eu não os lavar, você não terá parte comigo.', 'Jo 13:8'), J('Eu lhes dei o exemplo, para que façam como eu fiz.', 'Jo 13:15'), A('A bacia que eu trouxe. Ele se ajoelhou diante de todos. Diante de Judas também.')] },
    { id: 'ceia', x: -84, z: 7, obj: 'Fique do lado de fora, junto à porta', label: 'Ouvir da porta', falas: [N('Enquanto comiam, Jesus tomou o pão, deu graças, partiu-o e o deu aos discípulos.', 'Mt 26:26'), J('Isto é o meu corpo, dado por vocês. Façam isto em memória de mim.', 'Lc 22:19'), J('Este cálice é a nova aliança no meu sangue, derramado por vocês.', 'Lc 22:20'), J('Um de vocês vai me trair.', 'Mt 26:21'), N('Judas saiu. E era noite.', 'Jo 13:30'), Q('Judas passa por você na escada. Ninguém mais sabe aonde ele vai. Você sabe.', ['Segurar o braço dele.', 'esperanca', [N('Ele se solta e desce. O aparelho no seu bolso fica gelado. A mão dele não parou nem um segundo.')]], ['Dizer o nome dele.', 'amor', [N('Ele para, olha para você, e desce.')]], ['Ficar parado, chorando.', 'fe']), J('O Filho do homem vai, como está escrito a respeito dele.', 'Mc 14:21'), A('Não é que eu não consegui. É que ele está indo de propósito.')] },
    { id: 'getsemani', ir: [-10, 2, Math.PI], x: -10, z: -18, r: 4.5, obj: 'Entre no jardim, em silêncio', label: 'Parar a distância', falas: [J('A minha alma está triste até a morte. Fiquem aqui e vigiem.', 'Mc 14:34'), J('Aba, Pai, tudo te é possível. Afasta de mim este cálice. Mas não seja o que eu quero, e sim o que tu queres.', 'Mc 14:36'), N('Voltou e encontrou os discípulos dormindo.', 'Mc 14:37'), Q('Seus olhos também pesam.', ['Lutar contra o sono.', 'esperanca'], ['Admitir: "Eu também teria dormido."', 'fe']), N('Judas chegou com uma multidão armada e o beijou. Jesus foi preso. Todos os discípulos o abandonaram e fugiram.', 'Mc 14:43-50')] },
    { id: 'patio', tipo: 'escoltar', ir: [22, 34, 0], volta: [22, 34], x: 50, z: 17, r: 3.5, obj: 'Chegue ao pátio do sumo sacerdote sem que as patrulhas o vejam. Agache com C', label: 'Entrar no pátio', patrulha: [[[24, 18], [24, -14]], [[28, 34], [74, 34]], [[44, 26], [58, 26]]], falas: [A('Uma fogueira. Servos. E Pedro, de cabeça baixa.')] },
    { id: 'pedro', x: 50, z: 13, obj: 'Aproxime-se da fogueira', label: 'Aquecer as mãos', falas: [B('Criada', 'Você também estava com Jesus, o galileu.', 'Mt 26:69'), B('Pedro', 'Não sei do que você está falando.', 'Mt 26:70'), B('Os que estavam ali', 'Com certeza você é um deles. O seu jeito de falar o denuncia.', 'Mt 26:73'), B('Pedro', 'Não conheço esse homem!', 'Mt 26:74'), N('Na mesma hora o galo cantou. O Senhor se virou e olhou para Pedro. Ele saiu e chorou amargamente.', 'Lc 22:60-62'), Q('A criada olha para você. "E você? Também é dele?"', ['"Sou."', 'fe', [X('Criada', '(Ela abaixa a voz.) Então vá embora. Agora.')]], ['Não conseguir responder.', 'amor', [A('Eu julguei Pedro a vida inteira.')]])] },
    { id: 'pilatos', ir: [120, 26, Math.PI], env: { time: 0.3, exposure: 1.3, fogColor: 0xd8c8a8 }, som: { crowd: 1 }, x: 120, z: -3, r: 7, obj: 'Atravesse a multidão até o tribunal de Pilatos', label: 'Olhar para o tribunal', falas: [B('Pilatos', 'Você é o rei dos judeus?', 'Jo 18:33'), J('O meu Reino não é deste mundo.', 'Jo 18:36'), B('Pilatos', 'Não encontro nele motivo algum de acusação.', 'Jo 18:38'), N('Era costume soltar um preso na Páscoa. Pilatos ofereceu Jesus ou Barrabás.', 'Mt 27:15-17'), B('Multidão', 'Barrabás! Crucifique-o!', 'Mt 27:21-23'), Q('A multidão grita. Você está no meio dela.', ['Gritar: "Soltem Jesus!"', 'esperanca', [N('Sua voz some no barulho. Ninguém se vira.')]], ['Calar-se.', 'amor'], ['Dizer baixinho: "Barrabás sou eu."', 'fe']), N('Pilatos lavou as mãos, mandou açoitar Jesus e o entregou para ser crucificado.', 'Mt 27:24-26'), A('Foi gente que fez isto. Uma multidão, um juiz com medo, um amigo. Não "um povo". Eu estava lá dentro também.')] },
  ],
});

// O Gólgota e o túmulo vazio continuam na Jerusalém já construída
export const golgota = { ...jerusalem, id: 'golgota', title: 'O dia em que o céu escureceu', ref: 'Mateus 27–28 · João 19–20', spawn: { x: -98, z: 10, heading: -Math.PI / 2 } };

export const ascensao = cena({
  id: 'ascensao', act: ATO, title: 'Até o fim dos tempos', ref: 'Mateus 28:16-20 · João 20–21 · Atos 1', era: 'Quarenta dias depois', spawn: [-90, 16, Math.PI],
  env: { time: 0.86, exposure: 1.7, fogColor: 0x3a3a50 }, mood: { scale: 'lydian', density: 0.5 },
  chao: { pal: 'galilee', fn: (x, z) => 3 + Math.max(0, 1 - Math.hypot(x - 10, z + 10) / 60) ** 1.4 * 26 + Math.max(0, 1 - Math.hypot(x - 128, z) / 50) ** 1.4 * 18 + Math.sin(x * 0.07) * Math.cos(z * 0.06) * (Math.abs(x + 90) < 26 ? 0 : 0.8) },
  montar(ctx, k) { k.sala(-90, 0, 12, 10); k.casas([[-108, 2], [-72, 0], [-106, 20], [-72, 18]]); k.olivas(30, 128, 0, 80, 90, 31, (x, z) => Math.hypot(x - 128, z) < 9); k.olivas(22, 10, 20, 110, 90, 33, (x, z) => Math.hypot(x - 10, z + 10) < 14); k.capim(22000, 40, 0, 220, 200, () => false); },
  gente: [[-90, -2.4, M, 0, 0, 0], [-88, 1, { ...homem(4) }, 3.4, 0, 0], ...[-4, -3, -2, 2, 3, 4].map((q, i) => [-90 + q, -1.5 + (i % 2), homem(i + 2), 0, 0, 0]), [10, -14, M, 0, 1, 1], ...Array.from({ length: 11 }, (_, i) => [10 + Math.sin(-1.25 + i * 0.25) * 6, -14 + Math.cos(-1.25 + i * 0.25) * 6, { ...homem(i), pose: i % 3 ? POSE.NORMAL : POSE.KNEEL }, Math.PI - 1.25 + i * 0.25, 1, 1]), ...Array.from({ length: 11 }, (_, i) => [128 + Math.sin(-1.4 + i * 0.28) * 5, Math.cos(-1.4 + i * 0.28) * 5, { ...homem(i), pose: POSE.LOOK }, Math.PI - 1.4 + i * 0.28, 2, 2]), [122, -3, { robe: 0xffffff, hood: 0xffffff, glow: true }, 0.8, 2, 2], [134, -3, { robe: 0xffffff, hood: 0xffffff, glow: true }, -0.8, 2, 2]],
  passos: [
    { id: 'tome', x: -90, z: 3.4, obj: 'Entre na sala onde os discípulos se reúnem', label: 'Ficar junto à porta', falas: [N('As portas estavam trancadas. Jesus veio, pôs-se no meio deles e disse: "Paz seja com vocês!"', 'Jo 20:26'), J('Tomé, ponha o dedo aqui; veja as minhas mãos. Não seja incrédulo, mas crente.', 'Jo 20:27'), B('Tomé', 'Senhor meu e Deus meu!', 'Jo 20:28'), J('Você creu porque me viu. Felizes os que não viram e creram.', 'Jo 20:29'), A('Os que não viram. É de mim que ele fala. De mim em 2027, com o caderno aberto.')] },
    { id: 'monte', ir: [10, 44, Math.PI], env: { time: 0.34, exposure: 1.35, fogColor: 0xcfd8d8 }, x: 10, z: -6, r: 5, obj: 'Suba o monte na Galileia', label: 'Ouvir com os onze', falas: [N('Quando o viram, o adoraram; mas alguns duvidaram.', 'Mt 28:17'), J('Toda a autoridade me foi dada no céu e na terra.', 'Mt 28:18'), J('Vão e façam discípulos de todas as nações, batizando-os em nome do Pai, do Filho e do Espírito Santo, e ensinando-os a obedecer a tudo o que lhes ordenei.', 'Mt 28:19-20'), J('E eu estou com vocês todos os dias, até o fim dos tempos.', 'Mt 28:20'), Q('Todas as nações. Você conta nos dedos: dois mil anos, um oceano, uma cidade chamada Jundiaí.', ['"Então chegou até mim por causa deste dia."', 'esperanca'], ['"Alguns duvidaram, e ele os enviou também."', 'fe'])] },
    { id: 'subida', ir: [128, 26, Math.PI], x: 128, z: 7, r: 4, obj: 'Junte-se a eles no monte das Oliveiras', label: 'Olhar para o céu', falas: [B('Discípulos', 'Senhor, é agora que vais restaurar o reino a Israel?', 'At 1:6'), J('Não cabe a vocês saber os tempos ou as datas. Mas receberão poder quando o Espírito Santo descer sobre vocês, e serão minhas testemunhas, até os confins da terra.', 'At 1:7-8'), N('Depois disso, foi elevado às alturas à vista deles, e uma nuvem o encobriu.', 'At 1:9'), B('Dois homens de branco', 'Por que vocês estão olhando para o céu? Este Jesus voltará do mesmo modo como o viram subir.', 'At 1:11'), A('"Não cabe a vocês saber as datas." E eu vim parar aqui por causa de uma planilha de datas.')],
      fim: async (ctx, k) => { const b = ctx.beam(0xfff6e0, { radius: 7, height: 200, opacity: 0.4 }); b.position.set(128, 20, 0); ctx.audio.chord([0, 4, 7, 11, 14], 0.25); await k.wait(1800); } },
  ],
});
