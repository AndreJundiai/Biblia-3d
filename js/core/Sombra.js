// Malhas que só existem enquanto o mapa de sombra é desenhado: mais leves que as da cena, uma por objeto.
// O three monta a lista da cena antes de desenhar a sombra, então ligar e desligar aqui não muda o que a câmera vê.
export const sombras = new Set();
export function soSombra(m) { m.visible = false; m.castShadow = true; m.receiveShadow = false; sombras.add(m); return m; }
export function ligaSombras(renderer) {
  const mapa = renderer.shadowMap, faz = mapa.render;
  mapa.render = (luzes, cena, cam) => {
    if (!mapa.autoUpdate && !mapa.needsUpdate) return;
    for (const o of sombras) if (!o.parent) sombras.delete(o); else if (o.userData.cheia !== false) { o.visible = true; o.updateMatrixWorld(true); }
    faz.call(mapa, luzes, cena, cam); for (const o of sombras) o.visible = false;
  };
}
