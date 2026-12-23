// Roda antes do jogo, em JavaScript antigo de propósito: se o navegador não der conta, explica em vez de deixar a tela preta.
(function () {
  var ok = false, el;
  function avisa(t, recarrega) {
    if (!el) { el = document.createElement('div'); el.id = 'aviso'; el.setAttribute('role', 'alert'); document.body.appendChild(el); }
    el.innerHTML = ''; var p = document.createElement('p'); p.textContent = t; el.appendChild(p);
    if (recarrega) { var b = document.createElement('button'); b.textContent = 'Recarregar o jogo'; b.onclick = function () { location.reload(); }; el.appendChild(b); b.focus(); }
  }
  window.kairosAviso = avisa;
  window.kairosPronto = function () { ok = true; };
  try { ok = false; var g = document.createElement('canvas').getContext('webgl2'); if (!g) throw 0; var x = g.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); }
  catch (e) { window.kairosSemGL = true; avisa('Este aparelho ou navegador não abriu os gráficos 3D (WebGL 2). Atualize o navegador, ligue a "aceleração de hardware" nas configurações dele ou tente no Chrome, Edge, Firefox ou Safari 15 em diante.', false); return; }
  if (!(window.HTMLScriptElement && HTMLScriptElement.supports && HTMLScriptElement.supports('importmap'))) avisa('Este navegador é antigo demais para o jogo. Atualize-o (Chrome 89, Firefox 108, Safari 16.4 ou mais novos).', false);
  // Só vale antes de o jogo abrir: depois disso um erro isolado não derruba a partida
  window.addEventListener('error', function (e) { if (!ok && (!e.target || e.target === window || e.target.tagName === 'SCRIPT')) avisa('O jogo não conseguiu abrir. Confira a internet e recarregue.', true); }, true);
})();
