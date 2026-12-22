// Textos do mundo aberto: falas do povo, parábolas escondidas, capítulos da história.
export const STORY = [
  { id: 'belem', done: 'belem_gruta', x: 34, z: 578, title: 'A noite dos pastores', hint: 'Pastores nos campos de Belém' },
  { id: 'galileia', done: 'gal_tempestade', x: 196, z: -520, title: 'O chamado à beira-mar', hint: 'Margem do lago, perto de Cafarnaum' },
  { id: 'jerusalem', done: 'jer_tumulo', x: 28, z: 356, title: 'A semana em Jerusalém', hint: 'Dentro dos muros de Jerusalém' },
  { id: 'damasco', done: 'dam_ananias', x: 420, z: -731, title: 'O caminho de Damasco', hint: 'Estrada do norte, além do lago' },
  { id: 'efeso', done: 'efe_tumulto', x: -575, z: -150, title: 'Navio para Éfeso', hint: 'Porto de Cesareia' },
  { id: 'roma', done: 'rom_entrega', x: -575, z: -150, title: 'Navio para Roma', hint: 'Porto de Cesareia' },
  { id: 'patmos', done: 'pat_visao', x: -575, z: -150, title: 'Barco para Patmos', hint: 'Porto de Cesareia' },
  { id: 'visao', done: 'vis_selos', x: -575, z: -150, title: 'A visão', hint: 'Porto de Cesareia' },
  { id: 'novajerusalem', done: 'nj_fim', x: -575, z: -150, title: 'A cidade santa', hint: 'Porto de Cesareia' },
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
