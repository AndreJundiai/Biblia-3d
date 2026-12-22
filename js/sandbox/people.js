// Quem é cada morador: nome, idade, ofício, jeito, crença, e a memória que guarda de André. Tudo vem do lugar e do índice, então é sempre a mesma pessoa.
const H = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; return h >>> 0; };
const of = (l, h) => l[h % l.length];
const NAMES = { m: ['Yosef', 'Shimon', 'Yehuda', 'Eleazar', 'Yohanan', 'Hananias', 'Natan', 'Mattatias', 'Tobias', 'Zadoque', 'Menahem', 'Levi'], f: ['Miriam', 'Shelamzion', 'Marta', 'Yohana', 'Shifra', 'Ana', 'Raquel', 'Noemi', 'Dina', 'Lia'], gm: ['Lísias', 'Filon', 'Dionísio', 'Nicanor', 'Marcos', 'Rufo'], gf: ['Berenice', 'Lídia', 'Cloé', 'Júlia'] };
const JOBS = {
  jerusalem: ['pedreiro do Templo', 'cambista', 'vendedor de pombas', 'tecelão', 'padeiro', 'escriba', 'curtidor'], belem: ['pastor', 'lavrador', 'padeiro', 'oleiro'], jerico: ['colhedor de tâmaras', 'produtor de bálsamo', 'condutor de camelos', 'cobrador de impostos'],
  sicar: ['lavrador', 'pastor', 'oleiro', 'tecelão'], nazare: ['carpinteiro', 'vinhateiro', 'pedreiro', 'lavrador'], cafarnaum: ['pescador', 'remendador de redes', 'salgador de peixe', 'cobrador de impostos'], cesareia: ['estivador', 'mercador de vinho', 'marinheiro', 'mosaicista', 'professor de grego'],
};
const JOBS_F = ['tecelã', 'padeira', 'vendedora de azeite', 'parteira', 'ceramista', 'fiandeira'];
const MOOD = {
  curioso: ['Você tem jeito de quem vem de muito longe. De onde?', 'Conte uma novidade. Aqui nada muda.'], desconfiado: ['O que você quer?', 'Não costumo falar com estranhos.'], alegre: ['Que bom ver gente nova!', 'Hoje acordei cantando os salmos da subida.'],
  cansado: ['Mais um dia, mais um imposto.', 'As costas já não são as mesmas.'], generoso: ['Precisa de água? De pão? Fale.', 'Quem recebe um estrangeiro não perde nada.'],
};
const WANT = ['juntar o bastante para o dote da filha', 'pagar uma dívida antes da colheita', 'subir a Jerusalém na próxima festa', 'ver o irmão, que foi trabalhar longe', 'consertar o telhado antes das chuvas', 'aprender a ler'];
const KIN = ['Cuido da minha mãe viúva.', 'Tenho quatro filhos.', 'Me casei no ano passado.', 'Moro com meus irmãos no mesmo pátio.', 'Meu filho mais velho já trabalha comigo.'];
const FAITH = { judeu: ['O Eterno é um só. Recito isso toda manhã.', 'Esperamos o Ungido. Meu avô já esperava.'], samaritano: ['Nossos pais adoraram neste monte.', 'Também esperamos aquele que há de restaurar.'], gentio: ['Cada cidade tem os seus deuses. A minha tem muitos.', 'Gosto de ouvir na sinagoga, sentado no fundo.'] };

export function profile(town, i, face) {
  const h = H(town + ':' + i), woman = face === 'woman', faith = town === 'sicar' ? 'samaritano' : town === 'cesareia' && h % 5 < 3 ? 'gentio' : 'judeu', gent = faith === 'gentio';
  return { id: town + ':' + i, nome: of(NAMES[(gent ? 'g' : '') + (woman ? 'f' : 'm')], h >>> 3), idade: face === 'elder' ? 58 + h % 17 : face === 'youth' ? 14 + h % 6 : 21 + h % 29, oficio: face === 'elder' && h % 3 === 0 ? 'ancião da vila' : woman ? of(JOBS_F, h >>> 7) : of(JOBS[town] ?? JOBS.belem, h >>> 7), jeito: of(Object.keys(MOOD), h >>> 11), fe: faith, quer: of(WANT, h >>> 15), casa: face === 'youth' ? 'Moro com meus pais.' : of(KIN, h >>> 18) };
}
// Fala conforme quantas vezes já conversaram e o que ele lembra
export function speak(p, mem, bark) {
  mem.n = (mem.n ?? 0) + 1;
  if (mem.medo) { mem.medo = 0; return 'Foi você que levantou aquela pedra que brilha! Guarde isso. Não quero ver de novo.'; }
  if (mem.dor) { mem.dor = 0; return 'Você. Eu me lembro do que fez. Fique longe.'; }
  const l = [`Shalom. ${p.nome}, ${p.oficio}. ${of(MOOD[p.jeito], mem.n)}`, `Você voltou, André. ${p.casa}`, `Sabe o que eu queria? ${p.quer[0].toUpperCase() + p.quer.slice(1)}.`, of(FAITH[p.fe], p.idade)];
  return mem.n <= l.length ? l[mem.n - 1] : bark;
}
