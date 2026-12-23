// O celular KAIROS e o Modo Exegeta. Só mostra e registra: nada aqui muda os acontecimentos.
import { CAMPANHA, ESTUDO, TEMPO, EVANGELHOS } from '../data/estudo.js';
import { CODEX, LETTERS } from '../data/codex.js';
import { STORY, nextStory, PARABLES } from '../sandbox/content.js';

const el = (tag, text, cls) => { const e = document.createElement(tag); if (text !== undefined) e.textContent = text; if (cls) e.className = cls; return e; };
const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const CHAPTER = Object.fromEntries(STORY.map(s => [s.id, s.done]));

export class Kairos {
  constructor(state, { openMap, go, missoes, fecha }) {
    this.missoesDe = missoes; this.fecha = fecha;
    this.state = state; this.openMap = openMap; this.go = go; this.root = document.getElementById('kairos'); this.tab = 'agora'; this.study = null; this.query = '';
    this.body = this.root.querySelector('.k-body'); this.nav = this.root.querySelector('.k-nav');
    this.tabs = { agora: 'Agora', missoes: 'Missões', diario: 'Diário', exegeta: 'Modo Exegeta', busca: 'Buscar', tempo: 'Linha do tempo', evangelhos: '4 Evangelhos', palavras: 'Tradutor', decisoes: 'Decisões', andre: 'André' };
    for (const [k, n] of Object.entries(this.tabs)) { const b = el('button', n); b.dataset.tab = k; b.addEventListener('click', () => this.show(k)); this.nav.append(b); }
    const m = el('button', 'Mapa'); m.addEventListener('click', () => this.openMap()); this.nav.append(m);
  }
  // Capítulo que faz sentido estudar agora: o que se está jogando, ou o último concluído, ou o próximo
  current(region) { if (ESTUDO[region]) return region; const done = STORY.filter(s => this.state.isDone(s.done)); return (done.at(-1) ?? STORY[0]).id; }
  year() { const n = nextStory(this.state); return this.region === 'jundiai' ? '2027' : n?.ano ?? 'fora do tempo'; }
  show(tab = this.tab, study) {
    this.tab = tab; if (study) this.study = study; for (const b of this.nav.children) b.classList.toggle('on', b.dataset.tab === tab);
    this.root.querySelector('.k-date').textContent = this.year(); this.body.replaceChildren(); this[tab](this.body); this.body.scrollTop = 0;
  }
  para(b, t, x) { if (!x) return; const p = el('p'); p.append(el('b', t + ' '), x); b.append(p); }
  agora(b) {
    const n = nextStory(this.state); b.append(el('h3', n ? n.title : 'A jornada chegou ao fim'));
    if (n) { b.append(el('p', n.porque.at(-1)), el('p', `${n.hint} · ${n.ano}`, 'muted')); }
    b.append(el('p', 'Sem rede. Sem sinal. O aplicativo KAIROS não pode ser fechado nem desinstalado.', 'muted'), el('h4', 'Anomalia temporal'));
    const d = CAMPANHA.filter(c => c.regiao).length, f = STORY.filter(s => this.state.isDone(s.done)).length, bar = el('div', undefined, 'k-bar'), i = el('i'); i.style.width = f / STORY.length * 100 + '%'; bar.append(i); b.append(bar, el('p', `${f} de ${STORY.length} pontos atravessados. A volta para 2027 só aparece no fim da linha.`, 'muted'), el('h4', 'Campanha'));
    const ul = el('ul', undefined, 'k-camp'); for (const c of CAMPANHA) { const li = el('li', undefined, c.estado); li.append(el('b', c.n ? `${c.n}. ${c.t}` : c.t), el('span', c.ref), el('em', c.estado === 'pronto' ? 'jogável' : c.estado === 'parte' ? 'em parte. Falta: ' + c.falta : 'ainda não construído')); ul.append(li); } b.append(ul);
  }
  missoes(b) {
    const M = this.missoesDe?.(); b.append(el('h3', 'Missões')); if (!M) return b.append(el('p', 'As missões ficam no mundo aberto. Volte a ele para ver onde estão e continuar.', 'muted'));
    const L = M.lista(), nomes = { principal: 'Principais', secundaria: 'Secundárias', desafio: 'Desafios' }, vila = m => M.sb.constructor.vila(m.em[0]);
    b.append(el('p', `${L.filter(q => q.d.fim && !q.m.repete).length} de ${L.filter(q => !q.m.repete).length} concluídas. O marcador pode ser desligado em Opções.`, 'muted'));
    for (const c in nomes) { b.append(el('h4', nomes[c])); for (const { m, d, estado } of L.filter(q => q.m.classe === c)) {
      const a = el('article'); a.className = 'missao ' + estado; if (estado === 'fechada') { a.append(el('h4', '???'), el('p', 'Aparece quando a história avançar.', 'muted')); b.append(a); continue; }
      a.append(el('h4', m.nome), el('p', `${m.dono.nome} · ${vila(m)} · ${m.dif} · cerca de ${m.min} min${d.vezes > 1 ? ` · feita ${d.vezes} vezes` : ''}`, 'ref'), el('p', m.motivo));
      for (const t of estado === 'feita' ? [] : M.feitos(m)) a.append(el('p', '✓ ' + t, 'muted')); if (estado === 'ativa') a.append(el('p', '→ ' + M.passo?.obj)); if (estado === 'feita') a.append(el('p', '✓ Concluída', 'muted'));
      const bt = (t, fn) => { const x = el('button', t); x.addEventListener('click', () => { this.fecha(); fn(); }); a.append(x); };
      if (estado === 'ativa') bt('Guardar para depois', () => M.para()); else if (!M.sb.job) { if (estado === 'guardada') bt('Retomar daqui', () => M.retoma(m.id)); if (estado === 'nova') bt('Marcar no mapa', () => { const p = M.ponto(m.em); M.sb.waypoint = { x: p.x, z: p.z }; }); }
      if (estado === 'feita') { const s = el('details'); s.append(el('summary', 'O que é bíblico e o que é ficção')); for (const [k, t] of [['bib', 'Está na Bíblia.'], ['his', 'História.'], ['teo', 'Interpretação.'], ['fic', 'Ficção do jogo.']]) this.para(s, t, m.camadas[k]); a.append(s); }
      b.append(a); } }
  }
  exegeta(b) {
    const id = this.study && ESTUDO[this.study] ? this.study : this.current(this.region), e = ESTUDO[id], s = el('select'); this.study = id;
    for (const [k, v] of Object.entries(ESTUDO)) { const o = el('option', v.titulo); o.value = k; o.selected = k === id; s.append(o); } s.setAttribute('aria-label', 'Capítulo'); s.addEventListener('change', () => this.show('exegeta', s.value)); b.append(s, el('h3', e.titulo), el('p', e.ref, 'ref'));
    this.layers(b, e); b.append(el('h4', 'Estudo')); this.para(b, 'Contexto histórico.', e.historico); this.para(b, 'Contexto imediato.', e.imediato);
    for (const w of e.palavras) this.word(b, w); this.para(b, 'Interpretação histórico-gramatical.', e.interpretacao); this.para(b, 'Referências cruzadas.', e.cruzadas); this.para(b, 'Aplicação.', e.aplicacao); this.para(b, 'Arqueologia.', e.arqueologia); this.para(b, `Grau de certeza: ${e.certeza[0].toLowerCase()}.`, e.certeza[1]);
    if (e.visoes) { b.append(el('h4', 'Como o Apocalipse é lido')); for (const [k, v] of Object.entries(e.visoes)) this.para(b, k + ':', v); }
  }
  layers(b, e) { const d = el('dl', undefined, 'k-layers'); for (const [c, t, x] of [['bib', 'Está na Bíblia', e.biblico], ['his', 'Reconstrução provável', e.historicoProvavel], ['teo', 'Interpretação teológica', e.teologico], ['fic', 'Ficção do jogo', e.ficcao], ['dif', 'Onde o jogo difere do texto', e.diferencas]]) { const r = el('div', undefined, c); r.append(el('dt', t), el('dd', x)); d.append(r); } b.append(d); }
  word(b, [g, tr, s]) { const p = el('p', undefined, 'k-word'), i = el('span', g); i.lang = 'grc'; p.append(i, el('i', tr), el('span', s)); b.append(p); }
  registro(b) { const e = ESTUDO[this.study]; b.append(el('h3', 'Registro: ' + e.titulo), el('p', e.ref, 'ref')); this.layers(b, e); const m = el('button', 'Estudar este capítulo'); m.addEventListener('click', () => this.show('exegeta')); b.append(m); }
  diario(b) {
    const L = this.state.data.choices, ent = [['jun_sinal', 'Jundiaí', 'Uma luz saiu da tela. Quando abri os olhos, havia terra debaixo das minhas mãos.'], ...STORY.map(s => [s.done, s.title, s.diario])].filter(x => this.state.isDone(x[0]));
    b.append(el('h3', 'Diário de André')); if (!ent.length) b.append(el('p', 'Ainda sem anotações.', 'muted')); for (const [, t, x] of ent) b.append(el('h4', t), el('p', x));
    if (L.jun_nota) b.append(el('p', `No caderno que ficou em casa, a última linha era sobre: ${L.jun_nota}.`, 'muted'));
  }
  busca(b) {
    const i = el('input'); i.type = 'search'; i.placeholder = 'Pessoa, lugar, palavra ou referência'; i.setAttribute('aria-label', 'Buscar'); i.value = this.query; const out = el('div'); b.append(el('h3', 'Enciclopédia, textos e palavras'), i, el('p', 'Os textos são resumos e paráfrases com a referência. A Bíblia completa ainda não está no aparelho.', 'muted'), out);
    const run = () => { this.query = i.value; const q = norm(i.value.trim()); out.replaceChildren(); const hit = [];
      for (const id of this.state.data.codex) { const c = CODEX[id]; if (c) hit.push([c.title, c.ref, c.text, c.cat]); } for (const [k, e] of Object.entries(ESTUDO)) { hit.push([e.titulo, e.ref, e.interpretacao + ' ' + e.historico, 'Estudo']); for (const w of e.palavras) hit.push([`${w[0]} (${w[1]})`, '', w[2], 'Palavra']); }
      const r = hit.filter(h => !q || norm(h.join(' ')).includes(q)); out.append(el('p', `${r.length} resultado(s)`, 'muted')); for (const [t, ref, x, c] of r.slice(0, 40)) { const a = el('article'); a.append(el('h4', t), el('p', [c, ref].filter(Boolean).join(' · '), 'ref'), el('p', x)); out.append(a); } };
    i.addEventListener('input', run); i.addEventListener('keydown', e => { if (e.key !== 'Escape') e.stopPropagation(); }); run();
  }
  tempo(b) { b.append(el('h3', 'Linha do tempo'), el('p', 'Datas aproximadas; as discutidas estão marcadas.', 'muted')); const ul = el('ol', undefined, 'k-time'); for (const [d, t, r] of TEMPO) { const li = el('li'); if (r && (this.state.isDone(CHAPTER[r]) || (r === 'jundiai' && this.state.isDone('jun_sinal')))) li.className = 'on'; li.append(el('b', d), el('span', t)); ul.append(li); } b.append(ul); }
  evangelhos(b) {
    b.append(el('h3', 'Comparação dos quatro Evangelhos')); const w = el('div', undefined, 'k-scroll'), t = el('table'), h = el('tr'); for (const x of ['', 'Mateus', 'Marcos', 'Lucas', 'João', 'Repare']) h.append(el('th', x)); t.append(h);
    for (const r of EVANGELHOS) { const tr = el('tr'); r.forEach((x, i) => tr.append(el(i ? 'td' : 'th', x))); t.append(tr); } w.append(t); b.append(w);
  }
  palavras(b) { b.append(el('h3', 'Palavras no idioma original'), el('p', 'O aparelho não traduz frases; reconhece as palavras-chave de cada capítulo.', 'muted')); for (const e of Object.values(ESTUDO)) { b.append(el('h4', e.titulo)); for (const w of e.palavras) this.word(b, w); } }
  decisoes(b) {
    b.append(el('h3', 'Decisões'), el('p', 'Mudam André e as pessoas que ele encontra. Os acontecimentos das Escrituras não mudam.', 'muted')); const l = this.state.data.decisions ?? []; if (!l.length) b.append(el('p', 'Nenhuma ainda.', 'muted'));
    for (const d of [...l].reverse()) { const a = el('article'); a.append(el('p', d.t), el('p', d.onde, 'ref')); b.append(a); }
  }
  andre(b) {
    const D = this.state.data, v = D.virtues, cat = c => D.codex.filter(k => c.includes(CODEX[k]?.cat)).length, sb = D.sandbox ?? {}, par = sb.scrolls?.length ?? 0;
    b.append(el('h3', 'André, 33 anos'), el('p', 'Programador, de Jundiaí. Estes números contam o que ele aprendeu e praticou. Não medem fé nem salvação, que é dada pela graça, não por desempenho (Ef 2:8-9).', 'muted'));
    const ul = el('ul', undefined, 'k-attr'); for (const [n, x, how] of [['Discernimento', v.fe, 'escolhas nas conversas'], ['Coragem', v.esperanca, 'escolhas nas conversas'], ['Empatia', v.amor, 'escolhas nas conversas'], ['Conhecimento bíblico', cat(['Eventos', 'Pessoas', 'Epístolas']), 'entradas descobertas'], ['Conhecimento histórico', cat(['Lugares', 'Cultura']), 'entradas descobertas'], ['Sabedoria', par, `parábolas achadas, de ${PARABLES.length}`], ['Cartas levadas', D.letters.length, `de ${Object.keys(LETTERS).length}`], ['Pessoas conhecidas', Object.values(sb.people ?? {}).filter(p => p.n).length, 'moradores que lembram de você']]) { const li = el('li'); li.append(el('b', String(x)), el('span', n), el('em', how)); ul.append(li); } b.append(ul);
  }
}
