// Textos do mundo aberto: falas do povo, parábolas escondidas, capítulos da história.
export const STORY = [
  { id: 'belem', done: 'belem_gruta', x: 34, z: 578, title: 'A noite dos pastores', hint: 'Campos ao sul de Belém', ano: 'c. 6–4 a.C.', motivo: 'Confirme em que noite você caiu: ache os pastores',
    porque: ['O aparelho marca o reinado de Herodes. Se isso for verdade, há pastores no campo, ao sul daqui, e esta é a noite de Lucas 2.', 'Preciso ver com os meus olhos se isto é um sonho. Vou procurar os pastores no campo.'], diario: 'Eu sabia a história de cor. Não sabia o cheiro da palha, nem que a criança chorava. Fiquei em silêncio. Era ele.' },
  { id: 'galileia', done: 'gal_tempestade', x: 196, z: -520, title: 'O chamado à beira-mar', hint: 'Margem do lago, perto de Cafarnaum', ano: 'c. 28–30 d.C.', motivo: 'Trinta anos se passaram: encontre o homem que aquela criança se tornou',
    porque: ['O celular tremeu e a data saltou trinta anos. Para mim foi um piscar de olhos.', 'Falam de um mestre que chama pescadores, no lago da Galileia. O menino cresceu. Quero ouvir o que ele diz.'], diario: 'Ele falou de não se preocupar com o amanhã, e parecia que falava comigo. Depois mandou o vento calar. O vento calou.' },
  { id: 'jerusalem', done: 'jer_tumulo', x: 28, z: 356, title: 'A semana em Jerusalém', hint: 'Dentro dos muros de Jerusalém', ano: 'c. 30 ou 33 d.C.', motivo: 'Suba para a Páscoa. Você sabe o que vai acontecer e não pode impedir',
    porque: ['Todos sobem para a Páscoa. Eu sei o que vai acontecer em Jerusalém, e ninguém aqui sabe.', 'Pensei em avisar. Mas ele mesmo disse que veio para isso (Mc 10:45). O que me resta é não fugir. Vou subir com eles.'], diario: 'Saber o fim não me ajudou em nada na sexta-feira. No domingo, Maria veio correndo. O túmulo estava vazio.' },
  { id: 'damasco', done: 'dam_ananias', x: 420, z: -731, title: 'O caminho de Damasco', hint: 'Estrada do norte, além do lago', ano: 'c. 33–36 d.C.', motivo: 'Saulo saiu para prender os discípulos: siga a comitiva',
    porque: ['Estão prendendo gente que conheci. Um homem chamado Saulo saiu com cartas para fazer o mesmo em Damasco.', 'Li as cartas dele a vida inteira. Preciso ver quem ele era antes. Vou pela estrada do norte.'], diario: 'Tive raiva dele na estrada. Depois vi Ananias, com medo, entrar na casa e chamá-lo de irmão.' },
  { id: 'efeso', done: 'efe_tumulto', x: -575, z: -150, title: 'Navio para Éfeso', hint: 'Porto de Cesareia', ano: 'c. 52–55 d.C.', motivo: 'Ajude Priscila e Áquila a guardar as cópias das cartas',
    porque: ['Outro salto: quase vinte anos. A mensagem já atravessou o mar.', 'Priscila e Áquila trabalham com Paulo em Éfeso, e as cartas começam a circular. Copiar e guardar texto é algo que sei fazer. Há um navio em Cesareia.'], diario: 'Duas horas de gritos no teatro, e quase ninguém sabia o motivo. Parecia uma rede social. Salvamos os manuscritos.' },
  { id: 'roma', done: 'rom_entrega', x: -575, z: -150, title: 'Navio para Roma', hint: 'Porto de Cesareia', ano: 'c. 60–62 d.C.', motivo: 'Leve as cópias a Paulo, preso em Roma, e à igreja',
    porque: ['Paulo está preso em Roma, e as cópias precisam chegar à igreja de lá.', 'Alguém precisa levá-las. Desta vez não vou só olhar.'], diario: 'Ele está acorrentado e é o homem mais livre que já conheci. Entreguei as cartas. Um dia elas vão chegar até Jundiaí.' },
  { id: 'patmos', done: 'pat_visao', x: -575, z: -150, title: 'Barco para Patmos', hint: 'Porto de Cesareia', ano: 'c. 95 d.C.', motivo: 'Procure João, exilado em Patmos: talvez ele entenda por que você veio',
    porque: ['Mais de trinta anos de uma vez. Quase todos que conheci já morreram.', 'Resta João, exilado numa ilha. Se alguém pode me ajudar a entender o que testemunhei, é ele.'], diario: 'Ele não perguntou de que ano eu vinha. Disse apenas: "Escreva o que você viu" era a ordem que recebera.' },
  { id: 'visao', done: 'vis_selos', x: -575, z: -150, title: 'A visão', hint: 'Porto de Cesareia', ano: 'fora do tempo', motivo: 'Atravesse a porta aberta', porque: ['O relógio do aparelho parou.', 'João chama isto de porta aberta. Vou atravessar.'], diario: 'Não eram previsões para decifrar. Era um trono, e nele não havia ninguém com medo.' },
  { id: 'novajerusalem', done: 'nj_fim', x: -575, z: -150, title: 'A cidade santa', hint: 'Porto de Cesareia', ano: 'fora do tempo', motivo: 'Siga o rio até a árvore da vida', porque: ['A linha do tempo termina aqui.', 'Se existe um caminho de volta, passa por esta cidade.'], diario: 'Procurei uma saída e encontrei um lar. Agora sei o que fazer com o que sei: contar.' },
];

// Doze rolos: parábolas, resumidas com palavras próprias
export const PARABLES = [
  ['semeador', 'O semeador', 'Mt 13:3-9', -38, 545, 'Parte da semente caiu no caminho, parte nas pedras, parte entre espinhos. A que caiu em terra boa deu cem, sessenta e trinta por um.'],
  ['mostarda', 'O grão de mostarda', 'Mt 13:31-32', 128, -402, 'A menor das sementes cresce até virar árvore, e as aves fazem ninho nos seus ramos. Assim é o Reino.'],
  ['tesouro', 'O tesouro no campo', 'Mt 13:44', -298, -34, 'Um homem achou um tesouro num campo e, cheio de alegria, vendeu tudo o que tinha para comprar aquele campo.'],
  ['perola', 'A pérola de grande valor', 'Mt 13:45-46', -626, -178, 'O negociante que encontrou a pérola mais preciosa vendeu tudo o que possuía e a comprou.'],
  ['rede', 'A rede lançada ao mar', 'Mt 13:47-50', 236, -396, 'A rede recolhe peixes de toda espécie. Só na praia, cheia a rede, é feita a separação.'],
  ['ovelha', 'A ovelha perdida', 'Lc 15:3-7', -110, 486, 'Quem tem cem ovelhas e perde uma deixa as noventa e nove e procura a perdida até achá-la. E há festa por ela.'],
  ['filho', 'O filho que voltou', 'Lc 15:11-32', 392, 150, 'Gastou a herança, passou fome e voltou para pedir trabalho. O pai o viu de longe, correu e o abraçou.'],
  ['samaritano', 'O bom samaritano', 'Lc 10:30-37', 190, 356, 'Um sacerdote e um levita passaram de largo. O samaritano parou, cuidou das feridas e pagou a hospedaria.'],
  ['casa', 'A casa sobre a rocha', 'Mt 7:24-27', -196, 236, 'Vieram a chuva, os rios e os ventos. A casa sobre a rocha ficou de pé; a construída na areia caiu.'],
  ['talentos', 'Os talentos', 'Mt 25:14-30', -418, 104, 'Dois servos multiplicaram o que receberam. O terceiro, com medo, enterrou o seu talento.'],
  ['virgens', 'As dez virgens', 'Mt 25:1-13', 88, -140, 'Cinco levaram azeite de reserva e cinco não. O noivo chegou à meia-noite.'],
  ['rico', 'O rico insensato', 'Lc 12:16-21', 176, 470, 'Derrubou os celeiros para construir maiores. Naquela mesma noite pediram a sua vida.'],
].map(([id, title, ref, x, z, text]) => ({ id: 'par_' + id, title, ref, x, z, text }));

export const BARKS = {
  any: ['Shalom, viajante.', 'A paz esteja com você.', 'Que calor hoje! Beba água do poço.', 'Já viu o preço do trigo este ano?', 'Meu primo perdeu tudo na estrada de Jericó. Cuidado por lá.', 'Dizem que há rolos com parábolas escondidos por toda a terra.', 'Assobie (H) que a sua montaria vem, se ela gostar de você.'],
  noite: ['Está tarde. Procure uma hospedaria.', 'De noite a estrada é dos salteadores.', 'Olhe quantas estrelas…'],
  procurado: ['Fique longe de mim, os soldados estão atrás de você!', 'Eu não vi nada!', 'Dizem que Zaqueu, em Jericó, sabe como acertar as contas.'],
  jerusalem: ['Subi para a festa. A cidade está cheia!', 'O Templo brilha tanto que dói a vista.', 'Cuidado com os guardas do pretório.', 'Há beirais e pátios que só quem mora aqui conhece.'],
  belem: ['Belém é pequena, mas daqui veio o rei Davi.', 'Os pastores passam a noite nos campos, ao sul.', 'O pastor Eliabe perdeu ovelhas de novo.'],
  jerico: ['As tâmaras de Jericó são as melhores do mundo.', 'Zaqueu? O cobrador? Mudou muito, aquele ali.', 'O hospedeiro recebe até ferido na estrada.'],
  sicar: ['Este poço vem do tempo de Jacó.', 'Judeus e samaritanos quase não se falam. Que pena.', 'Você vem de longe? Tire água, sente-se.'],
  nazare: ['De Nazaré pode sair alguma coisa boa?', 'O dono da vinha está contratando.', 'Aqui todo mundo conhece todo mundo.'],
  cafarnaum: ['Os barcos voltaram vazios esta noite.', 'O centurião daqui ajudou a construir a sinagoga.', 'No cais sempre falta gente para puxar a rede.'],
  cesareia: ['Herodes fez um porto onde só havia areia!', 'Hoje tem corrida no hipódromo.', 'Navios para Éfeso e Roma saem do cais grande.', 'Os melhores cavalos da província são vendidos aqui.'],
};

export const TRY = [
  ['montar', 'Monte no seu jumento (F)'], ['pular', 'Pule de cima de uma montaria em galope'], ['entrega', 'Leve uma carga no prazo'],
  ['ovelha', 'Traga as ovelhas perdidas de volta'], ['pesca', 'Encha a rede em Cafarnaum'], ['vinha', 'Trabalhe um dia na vinha'], ['corrida', 'Ganhe a coroa em Cesareia'],
  ['salteadores', 'Limpe a estrada de Jericó'], ['samaritano', 'Socorra o homem ferido'], ['fuga', 'Despiste os soldados'], ['restituir', 'Acerte as contas com Zaqueu'],
  ['carro', 'Conduza o seu próprio carro (compre ou alugue)'], ['conserto', 'Conserte um carro quebrado'], ['cavalo', 'Tenha o seu próprio cavalo'], ['jordao', 'Atravesse o Jordão'], ['parabolas', 'Ache as 12 parábolas'],
];
