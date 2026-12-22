// As sete igrejas e as visões de Apocalipse 8–20. Imagens simplificadas, sem apontar datas nem pessoas de hoje.
import { cena, B, N, A, F, X, Q } from '../cenas.js';
import { figure } from '../../world/Builders.js';

const ATO = 'Ato III — Apocalipse', Cristo = (t, r) => B('Voz do Filho do homem', t, r);
const IG = [
  ['Éfeso', 'Conheço o seu trabalho e a sua perseverança. Mas você abandonou o seu primeiro amor.', 'Ap 2:2-4', 'Ao vencedor darei de comer da árvore da vida.', 'Ap 2:7', ['Lembrar de quando a fé era alegria, e voltar.', 'Trabalhar mais, para compensar.']],
  ['Esmirna', 'Conheço a sua aflição e a sua pobreza; mas você é rico. Não tenha medo do que vai sofrer.', 'Ap 2:9-10', 'Seja fiel até a morte, e eu lhe darei a coroa da vida.', 'Ap 2:10', ['Orar por quem sofre por causa do nome.', 'Achar que sofrimento é sempre castigo.']],
  ['Pérgamo', 'Você mora onde está o trono de Satanás e não negou a minha fé. Mas há entre vocês quem siga o ensino de Balaão.', 'Ap 2:13-14', 'Ao vencedor darei do maná escondido e uma pedra branca com um novo nome.', 'Ap 2:17', ['Ser firme também com o erro de dentro.', 'Aceitar tudo, para não ter briga.']],
  ['Tiatira', 'Suas obras de agora são maiores que as primeiras. Mas você tolera Jezabel, que se diz profetisa e engana os meus servos.', 'Ap 2:19-20', 'Apeguem-se com firmeza ao que vocês têm, até que eu venha.', 'Ap 2:25', ['Medir quem ensina pela Escritura.', 'Seguir quem fala com mais certeza.']],
  ['Sardes', 'Você tem fama de estar vivo, mas está morto. Desperte!', 'Ap 3:1-2', 'O vencedor será vestido de branco, e não apagarei o nome dele do livro da vida.', 'Ap 3:5', ['Admitir: "Sou assim às vezes."', 'Cuidar melhor da reputação.']],
  ['Filadélfia', 'Você tem pouca força, mas guardou a minha palavra. Pus diante de você uma porta aberta que ninguém pode fechar.', 'Ap 3:8', 'Farei do vencedor uma coluna no santuário do meu Deus.', 'Ap 3:12', ['Entrar pela porta, com a pouca força que se tem.', 'Esperar ficar forte primeiro.']],
  ['Laodiceia', 'Você não é frio nem quente. Diz: "Sou rico, não preciso de nada", e não sabe que é pobre, cego e nu.', 'Ap 3:15-17', 'Estou à porta e bato. Se alguém ouvir a minha voz e abrir, entrarei e cearei com ele.', 'Ap 3:20', ['Abrir a porta.', 'Dizer que está tudo bem.']],
];
const pos = i => { const a = -1.35 + i * 0.45; return [Math.sin(a) * 26, -Math.cos(a) * 26 + 4]; };
const VIS = { background: 0x0a0820, fogColor: 0x150f35, fog: 0.008, exposure: 1.25, stars: true, sun: 2.4, sunColor: 0xffe6c0, hemi: 2.6 };

export const igrejas = cena({
  id: 'igrejas', act: ATO, title: 'As sete igrejas', ref: 'Apocalipse 2–3', era: 'c. 95 d.C., visão', spawn: [0, 44, Math.PI], limite: 70, bloom: 0.5,
  env: { vision: VIS }, mood: { root: 130.81, scale: 'lydian', density: 0.5, wind: 0.1, crowd: 0 }, chao: { sem: 1, fn: () => 0 },
  montar(ctx, k) {
    const piso = new k.THREE.Mesh(new k.THREE.CircleGeometry(80, 64).rotateX(-Math.PI / 2), new k.THREE.MeshPhysicalMaterial({ color: 0x18204a, roughness: 0.35, metalness: 0.1, clearcoat: 1 })); piso.receiveShadow = true; k.world.add(piso);
    IG.forEach((c, i) => { const [x, z] = pos(i); k.prop('candelabro', x, z - 1.4); const l = new k.THREE.PointLight(0xffb060, 7, 15, 1.8); l.position.set(x, 3.4, z - 1.2); k.world.add(l); k.world.addCircleCollider(x, z - 1.4, 0.6); });
    ctx.vfx({ count: 700, box: [130, 30, 130], center: [0, 15, 0], vel: [0, 0.25, 0], spread: 0.2, colors: [0xffe0a0, 0xffffff], size: 0.5, life: 12 });
  },
  gente: [[0, -2, { mestre: 1 }, 0]],
  passos: [
    { id: 'chave', x: 0, z: 3, r: 4.5, obj: 'Aproxime-se de quem anda entre os candelabros', label: 'Ouvir', falas: [N('Ele tinha sete estrelas na mão direita, e andava no meio dos sete candelabros de ouro.', 'Ap 1:16; 2:1'), Cristo('As sete estrelas são os anjos das sete igrejas, e os sete candelabros são as sete igrejas.', 'Ap 1:20'), A('O próprio texto explica o símbolo. Guardo isto: primeiro, deixar o livro explicar o livro.')] },
    { id: 'cartas', tipo: 'visitar', obj: 'Ouça a mensagem a cada igreja', label: 'Ouvir a mensagem', pontos: IG.map(([n, a, ra, p, rp, [certo, errado]], i) => { const [x, z] = pos(i); return { x, z: z + 0.6, r: 3, label: `À igreja em ${n}`, falas: [Cristo(a, ra), Cristo(p, rp), Q(`E se a carta a ${n} chegasse à sua igreja?`, [certo, 'fe'], [errado, null, [A('Não. Isso é o que eu costumo fazer. Não é o que a carta pede.')]])] }; }), depois: [Cristo('Quem tem ouvidos, ouça o que o Espírito diz às igrejas.', 'Ap 3:22'), A('Sete igrejas de verdade, com endereço. Só duas não recebem repreensão. E ele não saiu do meio de nenhuma.')] },
  ],
});

const TROMB = [
  [-24, 14, 'As quatro primeiras trombetas', 0xff6030, [N('Granizo e fogo; um monte em chamas lançado ao mar; uma estrela que amarga as águas; um terço do sol, da lua e das estrelas escurece.', 'Ap 8:7-12'), A('Parece o Egito. As pragas de Êxodo, em escala de mundo.')]],
  [-10, 6, 'A quinta e a sexta', 0x9a40c0, [N('Gafanhotos sobem do abismo; um exército incontável avança. E os que restaram não se arrependeram.', 'Ap 9:1-21'), A('Um terço, não o todo. As trombetas ainda são aviso.')]],
  [10, 6, 'A mulher e o dragão', 0xff3030, [N('Uma mulher vestida de sol deu à luz um filho. O dragão quis devorá-lo, mas ele foi levado para junto de Deus.', 'Ap 12:1-5'), N('Miguel e seus anjos lutaram contra o dragão. A antiga serpente foi lançada à terra. Eles a venceram pelo sangue do Cordeiro.', 'Ap 12:7-11'), A('A história inteira do Evangelho em doze versículos.')]],
  [24, 14, 'A besta', 0x707880, [N('Uma besta saiu do mar e recebeu poder do dragão; outra saiu da terra e fazia o mundo adorá-la. Seu número é 666.', 'Ap 13:1-18'), X('KAIROS', 'Muitos estudiosos ligam o número a Nero, pelo valor das letras do nome. Outros o leem como símbolo do que nunca chega ao sete.'), Q('Você lembra de vídeos que apontam o nome de alguém de hoje.', ['"Já erraram tantas vezes. Não vou repetir."', 'fe'], ['"O texto pede perseverança, não caça a culpados." (Ap 13:10)', 'fe'])]],
];
const FIM = [
  [-22, -22, 'As sete taças', 0xffa020, [N('Sete anjos derramaram as taças da ira de Deus. "Tu és justo, ó Santo, porque julgaste estas coisas."', 'Ap 16:1-7'), N('Do trono saiu uma voz forte: "Está feito!"', 'Ap 16:17')]],
  [-8, -30, 'A queda da Babilônia', 0xc02040, [N('"Caiu! Caiu a grande Babilônia!" Os mercadores choravam, porque ninguém mais comprava as suas mercadorias: ouro, púrpura, vinho, trigo, e almas humanas.', 'Ap 18:2,11-13'), B('Voz do céu', 'Saiam dela, meu povo, para que não participem dos seus pecados.', 'Ap 18:4'), Q('Na lista de mercadorias, a última são pessoas.', ['"Em que Babilônia eu compro sem perguntar?"', 'amor'], ['"Todo império acha que não vai cair."', 'fe'])]],
  [8, -30, 'O cavaleiro do cavalo branco', 0xffffff, [N('Vi o céu aberto, e um cavalo branco. O cavaleiro se chama Fiel e Verdadeiro. Seu manto está tingido de sangue, e seu nome é a Palavra de Deus.', 'Ap 19:11-13'), N('No manto está escrito: Rei dos reis e Senhor dos senhores.', 'Ap 19:16'), A('Aquele que me pediu para tirar a pedra. O mesmo.')]],
  [22, -22, 'Os mil anos', 0xffd060, [N('Um anjo prendeu o dragão por mil anos. As almas dos que foram mortos por causa do testemunho de Jesus reinavam com Cristo.', 'Ap 20:1-6'), X('KAIROS', 'Pré-milenistas: Cristo volta antes dos mil anos. Pós-milenistas: volta depois de um longo tempo de avanço do evangelho. Amilenistas, posição adotada aqui: os mil anos são o tempo atual, em que Cristo já reina.'), Q('Três leituras, gente séria em todas.', ['"Todas esperam a mesma volta."', 'amor'], ['"Fico com uma, e continuo ouvindo as outras."', 'fe'])]],
];
const pontos = l => l.map(([x, z, n, , falas]) => ({ x, z: z + 1.6, r: 3.2, label: `Contemplar: ${n}`, falas }));

export const trombetas = cena({
  id: 'trombetas', act: ATO, title: 'Trombetas, taças e juízo', ref: 'Apocalipse 8–20', era: 'Visão', spawn: [0, 48, Math.PI], limite: 78, bloom: 0.6,
  env: { vision: { background: 0x1c0a12, fogColor: 0x2a1018, fog: 0.007, exposure: 1.1, stars: true, sun: 2.4, sunColor: 0xffc090, hemi: 2.4 } }, mood: { root: 98, scale: 'phrygian', density: 0.6, wind: 0.5, crowd: 0 }, chao: { sem: 1, fn: () => 0 },
  montar(ctx, k) {
    const T = k.THREE, w = k.world, piso = new T.Mesh(new T.CircleGeometry(90, 64).rotateX(-Math.PI / 2), new T.MeshPhysicalMaterial({ color: 0x2e1820, roughness: 0.4, metalness: 0.1, clearcoat: 0.8 })); piso.receiveShadow = true; w.add(piso);
    const quadro = ([x, z, , cor], i, passo) => { k.caixa(x, 0, z, 2.4, 0.6, 2.4, 'marble'); const g = new T.Group(); g.position.set(x, 3.4, z); const mt = k.m.glow(cor, 1.6), add = (geo, a = 0, b = 0, c = 0, m = mt) => { const o = new T.Mesh(geo, m); o.position.set(a, b, c); g.add(o); return o; };
      if (passo === 0) [() => { add(new T.IcosahedronGeometry(0.9, 0)); for (let q = 0; q < 6; q++) add(new T.IcosahedronGeometry(0.22, 0), Math.sin(q) * 1.6, q * 0.3 - 0.8, Math.cos(q) * 1.6); }, () => { for (let q = 0; q < 14; q++) add(new T.ConeGeometry(0.12, 0.7, 5), Math.sin(q * 2.4) * 1.3, Math.sin(q * 1.7), Math.cos(q * 2.4) * 1.3).rotation.z = q; }, () => { add(new T.SphereGeometry(0.6, 20, 14), 0, 0.6, 0, k.m.glow(0xffe080, 2.4)); for (let q = 0; q < 22; q++) add(new T.SphereGeometry(0.3 - q * 0.01, 10, 8), Math.sin(q * 0.42) * 1.5, -1 + q * 0.09, Math.cos(q * 0.42) * 1.5); }, () => { add(new T.DodecahedronGeometry(0.9, 0)); for (let q = 0; q < 7; q++) add(new T.ConeGeometry(0.16, 0.8, 6), Math.sin(q * 0.9) * 0.9, 0.8, Math.cos(q * 0.9) * 0.9); }][i]();
      else [() => { for (let q = 0; q < 7; q++) { const o = add(new T.CylinderGeometry(0.34, 0.12, 0.36, 14), Math.sin(q * 0.9) * 1.4, Math.sin(q) * 0.3, Math.cos(q * 0.9) * 1.4, k.m.gold); o.rotation.z = 0.8; } }, () => { for (let q = 0; q < 9; q++) add(new T.BoxGeometry(0.5, 0.8 + (q % 4) * 0.5, 0.5), (q % 3 - 1) * 0.7, 0, (Math.floor(q / 3) - 1) * 0.7).rotation.z = (q % 2 ? 1 : -1) * 0.25; }, () => { add(new T.SphereGeometry(0.5, 20, 14)); const o = add(new T.TorusGeometry(1.2, 0.06, 8, 48)); o.rotation.x = 1.3; add(new T.TorusGeometry(0.6, 0.05, 8, 40), 0, 0.8).rotation.x = 1.57; }, () => { for (let q = 0; q < 10; q++) add(new T.TorusGeometry(0.28, 0.07, 6, 14), 0, 1.6 - q * 0.36).rotation.y = q % 2 ? 1.57 : 0; }][i]();
      const l = new T.PointLight(cor, 9, 16, 1.8); l.position.y = 0.6; g.add(l); w.add(g); w.onUpdate((dt, t) => { g.visible = k.i() >= (passo ? 2 : 0); g.rotation.y += dt * 0.5; g.position.y = 3.4 + Math.sin(t + i) * 0.2; }); };
    TROMB.forEach((q, i) => quadro(q, i, 0)); FIM.forEach((q, i) => quadro(q, i, 1));
    // Grande trono branco (Ap 20:11) e os livros
    k.caixa(0, 0, -62, 16, 1, 12, 'marble', false); const tr = k.prop('trono', 0, -63, 0, 1); tr.scale.setScalar(2.6); const luz = new T.PointLight(0xffffff, 60, 70, 1.6); luz.position.set(0, 14, -54); w.add(luz); w.onUpdate(() => { tr.visible = k.i() >= 3; luz.intensity = k.i() >= 3 ? 26 : 0; });
    for (let i = 0; i < 40; i++) { const f = figure({ robe: 0xe8e4da, hood: 0xe8e4da, skin: 0xa87452 }), s = i % 2 ? 1 : -1; f.position.set(s * (8 + (i % 5) * 2.4), 0, -46 + Math.floor(i / 10) * 2.6); f.rotation.y = Math.PI; w.add(f); w.onUpdate(() => { f.visible = k.i() >= 3; }); }
    ctx.vfx({ count: 700, box: [150, 40, 150], center: [0, 20, 0], vel: [0, -0.5, 0], spread: 0.4, colors: [0xff9060, 0xffe0c0], size: 0.6, life: 14 });
  },
  passos: [
    { id: 'trombetas', tipo: 'visitar', obj: 'Contemple as visões que seguem as trombetas', label: 'Contemplar', antes: [A('Não tento descobrir em que ano isto acontece. O livro foi dado para que os servos dele perseverem. Olho, e leio.')], pontos: pontos(TROMB), fim: async ctx => { for (let i = 0; i < 3; i++) { ctx.audio.shofar(); await ctx.wait(700); } } },
    { id: 'anuncio', x: 0, z: -4, r: 5, obj: 'Uma voz soa no centro', label: 'Ouvir a voz', falas: [N('O sétimo anjo tocou a trombeta, e houve altas vozes no céu: "O reino do mundo se tornou de nosso Senhor e do seu Cristo, e ele reinará para todo o sempre."', 'Ap 11:15')] },
    { id: 'tacas', tipo: 'visitar', obj: 'Contemple o fim da Babilônia e a vitória', label: 'Contemplar', pontos: pontos(FIM) },
    { id: 'juizo', x: 0, z: -50, r: 5, obj: 'Aproxime-se do grande trono branco', label: 'Ficar diante do trono', falas: [N('Vi um grande trono branco e aquele que estava sentado nele. A terra e o céu fugiram da sua presença.', 'Ap 20:11'), N('Vi os mortos, grandes e pequenos, em pé diante do trono. Livros foram abertos, e outro livro, o livro da vida.', 'Ap 20:12'), N('A morte e o Hades foram lançados no lago de fogo.', 'Ap 20:14'), Q('Nenhuma pontuação sua aparece aqui. Coragem, empatia, conhecimento: nada disso é lido.', ['"Então só me resta o nome dele."', 'fe'], ['"Fui salvo pela graça, por meio da fé." (Ef 2:8)', 'fe'], ['Ficar em silêncio, com temor.', 'fe']), N('Então vi um novo céu e uma nova terra.', 'Ap 21:1')] },
  ],
});
