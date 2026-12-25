// Escreve em index.html a lista de módulos que o navegador já pode ir baixando (modulepreload).
// Sem isso ele só descobre cada arquivo depois de ler o anterior, e cada degrau custa uma ida ao servidor.
//   node tools/precarga.js          (rode de novo quando criar ou apagar um arquivo em js/)
const fs = require('fs'), path = require('path'), raiz = path.join(__dirname, '..'), vistos = new Set();
function le(arq) {
  arq = path.normalize(arq); if (vistos.has(arq)) return; vistos.add(arq); const s = fs.readFileSync(path.join(raiz, arq), 'utf8');
  for (const m of s.matchAll(/(?:^|[;\n])\s*(?:import|export)\s*(?:[\w*{}\s,$]+?\s*from\s*)?['"]([^'"]+)['"]/g)) {
    const q = m[1]; if (q === 'three') le('js/vendor/three.module.min.js'); else if (q.startsWith('three/addons/')) le('js/vendor/addons/' + q.slice(13)); else if (q.startsWith('.')) le(path.join(path.dirname(arq), q));
  }
}
le('js/main.js'); vistos.delete(path.normalize('js/main.js'));
const linhas = [...vistos].map(a => `  <link rel="modulepreload" href="./${a.split(path.sep).join('/')}">`).join('\n'), f = path.join(raiz, 'index.html'); let h = fs.readFileSync(f, 'utf8');
const bloco = `  <!-- precarga: node tools/precarga.js -->\n${linhas}\n  <!-- /precarga -->\n`;
h = /<!-- precarga:/.test(h) ? h.replace(/ {2}<!-- precarga:[\s\S]*?<!-- \/precarga -->\n/, bloco) : h.replace('</head>', bloco + '</head>');
fs.writeFileSync(f, h); console.log(vistos.size + ' módulos');
