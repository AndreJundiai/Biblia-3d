// Códice enciclopédico. As citações bíblicas são paráfrases livres (não uma tradução protegida),
// sempre acompanhadas da referência para consulta na sua Bíblia.
import { PARABLES } from '../sandbox/content.js';
import { ESTUDO } from './estudo.js';

export const CODEX = {
  intro: { cat: 'Sobre', title: 'O Viajante do Tempo', text: 'A viagem de André é ficção; a Bíblia não ensina viagem no tempo. André não muda a história: caminha por ela. De Belém a Patmos, cada encontro está ancorado em um livro e capítulo do Novo Testamento. As falas são paráfrases — abra sua Bíblia na referência indicada para ler o texto completo.' },

  kairos: { cat: 'Sobre', title: 'Kairós', ref: 'Mc 1:15 · Gl 4:4', text: 'O grego usa mais de uma palavra para tempo. Chrónos costuma indicar duração; kairós, a ocasião, o momento oportuno. Em Marcos 1:15, "o kairós se cumpriu". A diferença entre os termos não é rígida, e Gálatas 4:4 usa chrónos para dizer algo parecido.' },
  // ---------------- Lugares
  belem: { cat: 'Lugares', title: 'Belém', ref: 'Mt 2:1-12 · Lc 2:1-20 · Mq 5:2', text: 'Pequena aldeia da Judeia a cerca de 9 km de Jerusalém, cidade de Davi. Muitas casas eram construídas sobre grutas de calcário usadas como estábulo; daí a antiga tradição de que o nascimento ocorreu numa gruta. A manjedoura era um cocho de pedra ou barro.' },
  galileia: { cat: 'Lugares', title: 'Cafarnaum e o Mar da Galileia', ref: 'Mt 4:13 · Mc 1:21 · Lc 5:1-11', text: 'Lago de água doce de ~21 km, a 210 m abaixo do nível do mar, cercado de colinas de basalto. Cafarnaum era uma vila de pescadores na rota comercial, com casas de basalto escuro agrupadas em pátios e uma sinagoga. Os ventos que descem das colinas podem levantar tempestades súbitas.' },
  jerusalem: { cat: 'Lugares', title: 'Jerusalém e o Templo de Herodes', ref: 'Mc 11 · Jo 2:20', text: 'Herodes, o Grande, ampliou o Monte do Templo numa esplanada de ~14 hectares, com o Pórtico Real ao sul e o Santuário revestido de mármore branco e ouro. A obra começou por volta de 20 a.C. e só terminou em 63 d.C. — sete anos antes da destruição por Tito, em 70 d.C.' },
  damasco: { cat: 'Lugares', title: 'A estrada para Damasco', ref: 'At 9:1-19', text: 'Damasco, na Síria romana, tinha numerosa comunidade judaica. Saulo de Tarso viajava para lá com cartas do sumo sacerdote para prender seguidores do "Caminho" quando foi detido por uma luz do céu.' },
  efeso: { cat: 'Lugares', title: 'Éfeso', ref: 'At 19 · Ef 1:1 · Ap 2:1-7', text: 'Capital da província da Ásia, um dos maiores centros do Império, sede do templo de Ártemis (uma das sete maravilhas). Seu teatro comportava cerca de 24 mil pessoas. Paulo ficou ali quase três anos.' },
  roma: { cat: 'Lugares', title: 'Roma', ref: 'At 28:16-31 · Rm 1:7', text: 'Capital do Império, com cerca de um milhão de habitantes. Paulo chegou como prisioneiro pela Via Ápia e viveu dois anos em uma casa alugada, sob guarda, recebendo todos os que o procuravam.' },
  patmos: { cat: 'Lugares', title: 'Ilha de Patmos', ref: 'Ap 1:9', text: 'Pequena ilha rochosa do mar Egeu, usada pelos romanos como lugar de exílio. Ali João recebeu a Revelação "por causa da palavra de Deus e do testemunho de Jesus".' },
  novaJerusalem: { cat: 'Lugares', title: 'A Nova Jerusalém', ref: 'Ap 21–22', text: 'Cidade que desce do céu, com muro de jaspe, doze portas de pérola e rua de ouro puro como vidro transparente. Não há templo nela, pois Deus e o Cordeiro são o seu templo; nem sol, pois a glória de Deus a ilumina. O rio da água da vida corre do trono, e a árvore da vida está dos dois lados.' },

  // ---------------- Eventos
  natividade: { cat: 'Eventos', title: 'O nascimento', ref: 'Lc 2:8-14', text: 'Pastores que guardavam rebanhos à noite receberam o anúncio do anjo: nasceu na cidade de Davi um Salvador. O sinal seria simples — um recém-nascido envolto em faixas, deitado numa manjedoura.' },
  magos: { cat: 'Eventos', title: 'A estrela e os magos', ref: 'Mt 2:1-11', text: 'Magos vindos do Oriente seguiram uma estrela e trouxeram ouro, incenso e mirra. O termo grego "magoi" designava sábios e astrólogos, provavelmente da Pérsia ou da Babilônia.' },
  sermao: { cat: 'Eventos', title: 'O Sermão do Monte', ref: 'Mt 5–7', text: 'Sentado num monte junto ao lago, Jesus ensinou as bem-aventuranças, a oração do Pai Nosso e a regra de ouro. A tradição situa o local numa encosta acima de Tabgha, cuja forma natural funciona como anfiteatro acústico.' },
  tempestade: { cat: 'Eventos', title: 'A tempestade acalmada', ref: 'Mc 4:35-41', text: 'Atravessando o lago à noite, os discípulos enfrentaram um grande vendaval enquanto Jesus dormia na popa. Ele repreendeu o vento e disse ao mar: "Silêncio! Aquieta-te!" — e houve grande bonança.' },
  entrada: { cat: 'Eventos', title: 'A entrada em Jerusalém', ref: 'Mt 21:1-11 · Jo 12:12-15', text: 'Montado num jumento, cumprindo Zacarias 9:9, Jesus entrou na cidade enquanto a multidão estendia mantos e ramos de palmeira e clamava "Hosana!".' },
  cruz: { cat: 'Eventos', title: 'A crucificação', ref: 'Mt 27:45-54 · Jo 19:30', text: 'Fora dos muros, no lugar chamado Gólgota, houve trevas sobre a terra do meio-dia às três da tarde. "Está consumado", disse Jesus. O véu do santuário rasgou-se de alto a baixo, e o centurião declarou: "Verdadeiramente este era Filho de Deus."' },
  ressurreicao: { cat: 'Eventos', title: 'O túmulo vazio', ref: 'Jo 20:1-18 · Mt 28:1-10', text: 'No primeiro dia da semana, ainda escuro, Maria Madalena encontrou a pedra removida do túmulo. Túmulos herodianos eram selados com grandes pedras circulares que rolavam num sulco.' },
  conversao: { cat: 'Eventos', title: 'A luz no caminho', ref: 'At 9:3-9', text: 'Uma luz do céu cercou Saulo; caindo por terra, ouviu: "Saulo, Saulo, por que me persegues?" Ficou três dias sem ver, até que Ananias impôs as mãos sobre ele.' },
  tumulto: { cat: 'Eventos', title: 'O tumulto de Éfeso', ref: 'At 19:23-41', text: 'O ourives Demétrio, que fazia nichos de prata de Ártemis, incitou os artesãos contra Paulo. A cidade se encheu de confusão e a multidão correu ao teatro gritando por duas horas: "Grande é a Ártemis dos efésios!" O escrivão da cidade finalmente dispersou a assembleia.' },
  selos: { cat: 'Eventos', title: 'Os sete selos', ref: 'Ap 6:1–8:1', text: 'O Cordeiro abre um livro selado com sete selos. Os quatro primeiros liberam cavaleiros: o cavalo branco (conquista), o vermelho (guerra), o preto (fome) e o amarelo/pálido (morte). O quinto mostra as almas sob o altar; o sexto, um grande terremoto; ao abrir o sétimo, "houve silêncio no céu por cerca de meia hora".' },
  trono: { cat: 'Eventos', title: 'A sala do trono', ref: 'Ap 4–5', text: 'Um trono no céu, com um arco-íris semelhante à esmeralda, vinte e quatro anciãos, quatro seres viventes e diante do trono um mar de vidro, semelhante ao cristal.' },

  // ---------------- Pessoas
  pastores: { cat: 'Pessoas', title: 'Os pastores', ref: 'Lc 2:8-20', text: 'Pastores eram trabalhadores humildes, muitas vezes de baixa reputação social. São eles os primeiros a ouvir o anúncio e os primeiros a espalhar a notícia.' },
  pedro: { cat: 'Pessoas', title: 'Simão Pedro', ref: 'Mt 4:18-20 · Lc 5:1-11', text: 'Pescador de Betsaida que morava em Cafarnaum, irmão de André. Deixou as redes para seguir Jesus e se tornou uma das colunas da igreja de Jerusalém.' },
  centuriao: { cat: 'Pessoas', title: 'O centurião', ref: 'Mc 15:39', text: 'Oficial romano que comandava cerca de 80 legionários. Equipado com cota de malha ou lorica segmentata, elmo com crista transversal e a vitis (bastão de videira) que simbolizava sua patente.' },
  paulo: { cat: 'Pessoas', title: 'Paulo de Tarso', ref: 'At 9 · Fp 3:5', text: 'Fariseu, cidadão romano, fabricante de tendas. Depois de Damasco, viajou cerca de 16 mil km pelo Mediterrâneo fundando comunidades e escrevendo cartas que formam boa parte do Novo Testamento.' },
  priscila: { cat: 'Pessoas', title: 'Priscila e Áquila', ref: 'At 18:2-3, 26 · Rm 16:3-5', text: 'Casal de fabricantes de tendas expulso de Roma por Cláudio. Trabalhou com Paulo em Corinto e em Éfeso e acolheu uma igreja em sua casa.' },
  joao: { cat: 'Pessoas', title: 'João, o vidente de Patmos', ref: 'Ap 1:1-2, 9', text: 'Servo de Deus exilado em Patmos. A tradição antiga o identifica com o apóstolo João, filho de Zebedeu, que teria vivido em Éfeso até idade avançada.' },
  demetrio: { cat: 'Pessoas', title: 'Demétrio, o ourives', ref: 'At 19:24-27', text: 'Líder dos artesãos de prata de Éfeso, temia que a pregação de Paulo arruinasse o comércio de imagens de Ártemis e o prestígio do templo.' },

  // ---------------- Cultura
  inscricao: { cat: 'Cultura', title: 'Ler uma inscrição quebrada', ref: 'Dt 4:2', text: 'Quando falta um pedaço, o estudioso marca a lacuna e diz o que é leitura, o que é provável e o que não se sabe. A pedra de Eliezer é ficção do jogo. Existem inscrições reais do século I em Jerusalém, como a de Teódoto, em grego, que fala de uma sinagoga com quartos e água para quem vinha de longe.' },
  legiao: { cat: 'Cultura', title: 'O legionário romano', text: 'No século I usava lorica segmentata (placas de ferro) ou lorica hamata (cota de malha), elmo galea, escudo retangular scutum, espada curta gladius e dardos pila. Na Judeia, as tropas eram em grande parte auxiliares recrutados localmente.' },
  vestes: { cat: 'Cultura', title: 'Vestimentas e pigmentos', text: 'A túnica (chiton) de linho ou lã, o manto (himation) e as franjas (tsitsit) nos cantos. Pigmentos naturais: índigo (azul), garança (vermelho), açafrão e romã (amarelo), e a caríssima púrpura de Tiro extraída de moluscos.' },
  idiomas: { cat: 'Cultura', title: 'Línguas do século I', text: 'O aramaico era a língua cotidiana da Galileia e da Judeia; o hebraico, a língua das Escrituras e do culto; o grego koiné, a língua comum do comércio no Mediterrâneo oriental (e do Novo Testamento); o latim, a língua da administração e do exército romano.' },
  casas: { cat: 'Cultura', title: 'Casas galileias', ref: 'Mc 2:1-4', text: 'Paredes de basalto sem argamassa, telhados planos de vigas cobertas com ramos e barro compactado, acessados por escada externa. Por isso os amigos do paralítico puderam abrir o telhado para descê-lo até Jesus.' },
  barco: { cat: 'Cultura', title: 'O barco de Ginosar', text: 'Em 1986, uma seca revelou no lago um barco de pesca do século I com 8,2 m de comprimento, feito de cedro e carvalho com remendos de várias madeiras. Levava cerca de 13 pessoas — o tamanho dos barcos dos Evangelhos.' },

  // ---------------- Epístolas (desbloqueadas ao coletar cartas)
  ep_romanos: { cat: 'Epístolas', title: 'Romanos', ref: 'Rm 1:16-17 · 8:38-39', text: 'Escrita por Paulo de Corinto (c. 57 d.C.) a uma igreja que ainda não visitara. A justiça de Deus revelada pela fé, e nada pode nos separar do amor de Deus.' },
  ep_corintios: { cat: 'Epístolas', title: '1 e 2 Coríntios', ref: '1Co 13 · 2Co 4:7', text: 'Cartas a uma igreja dividida numa cidade portuária rica. Inclui o hino ao amor: o amor é paciente, é bondoso… agora permanecem a fé, a esperança e o amor; o maior deles é o amor.' },
  ep_galatas: { cat: 'Epístolas', title: 'Gálatas', ref: 'Gl 3:28 · 5:22-23', text: 'Defesa apaixonada da liberdade em Cristo: não há judeu nem grego, escravo nem livre, homem nem mulher. O fruto do Espírito é amor, alegria, paz…' },
  ep_efesios: { cat: 'Epístolas', title: 'Efésios', ref: 'Ef 2:8-10 · 6:10-18', text: 'A unidade da igreja como um só corpo, e a "armadura de Deus" — imagem talvez inspirada no próprio soldado romano que vigiava o apóstolo.' },
  ep_filipenses: { cat: 'Epístolas', title: 'Filipenses', ref: 'Fp 4:4-7, 13', text: 'Carta de alegria escrita da prisão. "Alegrem-se sempre no Senhor."' },
  ep_colossenses: { cat: 'Epístolas', title: 'Colossenses', ref: 'Cl 1:15-20', text: 'Cristo como imagem do Deus invisível, em quem tudo subsiste.' },
  ep_tessalonicenses: { cat: 'Epístolas', title: '1 e 2 Tessalonicenses', ref: '1Ts 4:13-18', text: 'Provavelmente os textos mais antigos do Novo Testamento (c. 50 d.C.), com consolo sobre os que já morreram e a esperança da vinda do Senhor.' },
  ep_pastorais: { cat: 'Epístolas', title: '1 e 2 Timóteo, Tito', ref: '2Tm 4:7', text: 'Orientações a líderes de comunidades. "Combati o bom combate, terminei a corrida, guardei a fé."' },
  ep_filemom: { cat: 'Epístolas', title: 'Filemom', ref: 'Fm 15-16', text: 'Bilhete pessoal pedindo que o escravo fugitivo Onésimo seja recebido "não mais como escravo, mas como irmão amado".' },
  ep_hebreus: { cat: 'Epístolas', title: 'Hebreus', ref: 'Hb 11:1 · 12:1-2', text: 'A fé é a certeza do que se espera. A grande "nuvem de testemunhas" encoraja a correr com perseverança.' },
  ep_tiago: { cat: 'Epístolas', title: 'Tiago', ref: 'Tg 2:14-17', text: 'Sabedoria prática: a fé sem obras é morta; cuidar de órfãos e viúvas é a religião pura.' },
  ep_pedro: { cat: 'Epístolas', title: '1 e 2 Pedro', ref: '1Pe 3:15', text: 'Esperança viva para cristãos dispersos que sofriam hostilidade: estejam sempre prontos a dar a razão da esperança que há em vocês.' },
  ep_joao: { cat: 'Epístolas', title: '1, 2 e 3 João', ref: '1Jo 4:7-8', text: 'Deus é amor; quem ama nasceu de Deus.' },
  ep_judas: { cat: 'Epístolas', title: 'Judas', ref: 'Jd 24-25', text: 'Breve exortação a batalhar pela fé, encerrada com uma das doxologias mais belas do Novo Testamento.' },
};

// Mundo aberto: parábolas encontradas e lições dos trabalhos
for (const p of PARABLES) CODEX[p.id] = { cat: 'Parábolas', title: p.title, ref: p.ref, text: p.text };
Object.assign(CODEX, {
  par_zaqueu: { cat: 'Pessoas', title: 'Zaqueu', ref: 'Lc 19:1-10', text: 'Chefe dos cobradores de impostos em Jericó, baixo de estatura e rico. Subiu numa figueira para ver Jesus passar e acabou recebendo-o em casa. Prometeu dar metade dos bens aos pobres e devolver quatro vezes o que tivesse tirado.' },
  par_corrida: { cat: 'Cultura', title: 'A coroa que não murcha', ref: '1Co 9:24-25', text: 'Paulo usou as corridas dos estádios como imagem: os atletas se esforçam por uma coroa de folhas que seca; o cristão, por uma que não se desfaz.' },
  pescaBC: { cat: 'Eventos', title: 'A pesca maravilhosa', ref: 'Lc 5:1-11 · Jo 21:1-11', text: 'Depois de uma noite sem apanhar nada, os pescadores lançaram as redes mais uma vez, e elas quase se romperam. Na praia, deixaram tudo e o seguiram.' },
});

export const LETTERS = {
  ep_romanos: 'Carta aos Romanos',
  ep_corintios: 'Cartas aos Coríntios',
  ep_galatas: 'Carta aos Gálatas',
  ep_efesios: 'Carta aos Efésios',
  ep_filipenses: 'Carta aos Filipenses',
  ep_colossenses: 'Carta aos Colossenses',
  ep_tessalonicenses: 'Cartas aos Tessalonicenses',
  ep_pastorais: 'Cartas a Timóteo e Tito',
  ep_filemom: 'Bilhete a Filemom',
  ep_hebreus: 'Carta aos Hebreus',
  ep_tiago: 'Carta de Tiago',
  ep_pedro: 'Cartas de Pedro',
  ep_joao: 'Cartas de João',
  ep_judas: 'Carta de Judas',
};

// Capítulos sem verbete próprio usam o contexto histórico do Modo Exegeta
for (const [k, e] of Object.entries(ESTUDO)) if (k !== 'visao' && k !== 'novajerusalem') CODEX[k] ??= { cat: 'Eventos', title: e.titulo, ref: e.ref, text: e.historico };
