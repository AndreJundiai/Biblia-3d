// Mapa do Mediterrâneo no século I, desenhado em canvas a partir de contornos simplificados
// (longitude/latitude). As regiões desbloqueadas podem ser revisitadas clicando.
const LON0 = 8, LON1 = 39, LAT0 = 29, LAT1 = 46;

export const GEO = {
  jordao: [35.55, 31.84], antioquia: [36.16, 36.2], filipos: [24.28, 41.01], atenas: [23.72, 37.98], corinto: [22.88, 37.9], naufragio: [14.4, 35.95],
  belem: [35.2, 31.7], galileia: [35.57, 32.88], jerusalem: [35.23, 31.78], damasco: [36.3, 33.51],
  efeso: [27.34, 37.94], roma: [12.48, 41.9], patmos: [26.55, 37.31], visao: [25.6, 36.4], novajerusalem: [33.6, 30.6],
};
const LABEL_OFFSET = { corinto: [-62, 16], jordao: [10, 14], jerusalem: [-70, 4], belem: [-46, 18], galileia: [10, -6], visao: [-60, 16], novajerusalem: [-110, 18] };

const LAND = [
  // Itália
  [[7.5, 46], [7.5, 44], [9, 44.4], [10.2, 43.9], [11, 42.4], [12.3, 41.7], [13.5, 41.2], [15.6, 40], [16, 38], [15.7, 38], [16.6, 39.6], [17.2, 39.4], [18.5, 40.2], [17, 40.5], [15.7, 41.9], [14, 42.6], [13.6, 43.5], [12.4, 44.2], [12.3, 45.4], [13.7, 45.7], [13.7, 46]],
  // Sicília, Sardenha, Córsega
  [[12.4, 37.8], [15.1, 38.2], [15.6, 38.3], [15.1, 36.7], [14.3, 37], [12.5, 37.6]],
  [[8.4, 39], [9.6, 39.2], [9.8, 41], [9.2, 41.3], [8.2, 40.9]],
  [[8.6, 41.4], [9.4, 41.4], [9.5, 43], [8.6, 42.6]],
  // Bálcãs e Grécia
  [[13.7, 46], [13.7, 45.7], [14.5, 45.2], [15.2, 44.2], [16, 43.5], [17.5, 43], [19, 42], [19.5, 41.5], [19.4, 40.4], [20.1, 39.6], [20.7, 39], [21.1, 38.3], [21.6, 37.5], [21.7, 36.8], [22.4, 36.4], [23.2, 36.5], [22.8, 37.6], [23.4, 38], [24, 38.2], [22.9, 38.9], [23.3, 39.4], [22.6, 40.3], [23.7, 40.2], [24.4, 40.9], [26, 40.8], [26.2, 41.4], [27, 42], [28, 42], [28.9, 43], [28.6, 44], [29.7, 45], [30, 46]],
  // Ásia Menor, Levante, Egito e Norte da África
  [[26.2, 40.1], [27.5, 40.4], [29, 41.1], [31, 41.2], [33.3, 42], [35.2, 42], [36.7, 41.3], [38.5, 40.9], [39, 40.9], [39, 28.5], [8, 28.5], [8, 37.2], [9.5, 37.3], [10.3, 37], [11, 35.5], [10.2, 34.3], [11, 33.3], [13, 32.9], [15, 32.4], [15.5, 31.5], [17.5, 31], [19, 30.3], [20, 31], [20, 32], [21, 32.8], [23, 32.6], [25, 31.6], [28, 31], [29.8, 31.2], [31, 31.6], [32.3, 31.3], [33.5, 31.1], [34.5, 31.5], [35, 32.8], [35.5, 33.9], [35.9, 35], [35.8, 35.8], [36, 36.9], [34.6, 36.8], [33.5, 36.2], [32, 36.1], [30.6, 36.8], [29.6, 36.2], [28.2, 36.7], [27.3, 37], [27.2, 37.9], [26.3, 38.3], [26.8, 38.6], [26.7, 39.3]],
  // Creta, Chipre
  [[23.5, 35.6], [24.5, 35.4], [26.3, 35.3], [26.1, 35], [24.7, 34.9], [23.6, 35.2]],
  [[32.3, 35], [33, 35.4], [34.6, 35.7], [34, 35], [33, 34.6], [32.4, 34.7]],
];

const proj = ([lon, lat], w, h) => [(lon - LON0) / (LON1 - LON0) * w, (LAT1 - lat) / (LAT1 - LAT0) * h];

export function drawMap(cv, regions, state, current) {
  const g = cv.getContext('2d');
  const w = cv.width, h = cv.height;
  const sea = g.createLinearGradient(0, 0, 0, h);
  sea.addColorStop(0, '#2c4a5a'); sea.addColorStop(1, '#1d3442');
  g.fillStyle = sea; g.fillRect(0, 0, w, h);
  g.fillStyle = '#c9b48a'; g.strokeStyle = '#7a6a4a'; g.lineWidth = 1.5;
  for (const poly of LAND) {
    g.beginPath();
    poly.forEach((p, i) => { const [x, y] = proj(p, w, h); i ? g.lineTo(x, y) : g.moveTo(x, y); });
    g.closePath(); g.fill(); g.stroke();
  }
  // Rota de Paulo para Roma (At 27–28), tracejada
  g.setLineDash([6, 6]); g.strokeStyle = 'rgba(255,230,170,0.55)'; g.lineWidth = 2;
  g.beginPath();
  [[35.2, 32.5], [33.5, 34.5], [29, 36], [25, 35.2], [14.5, 35.9], [15.6, 38.1], [14.2, 40.8], [12.48, 41.9]].forEach((p, i) => { const [x, y] = proj(p, w, h); i ? g.lineTo(x, y) : g.moveTo(x, y); });
  g.stroke(); g.setLineDash([]);
  g.font = 'italic 15px Georgia'; g.fillStyle = 'rgba(255,240,210,0.5)';
  g.fillText('MARE NOSTRUM', w * 0.33, h * 0.68);
  g.fillText('Pontus Euxinus', w * 0.66, h * 0.12);
  g.fillText('Ásia', w * 0.72, h * 0.37);
  g.fillText('Judeia', w * 0.86, h * 0.86);
  g.fillText('Egito', w * 0.7, h * 0.95);
  g.fillText('Acaia', w * 0.47, h * 0.47);
  for (const r of regions) {
    const unlocked = state.data.unlockedRegions.includes(r.id);
    const [x, y] = proj(GEO[r.id], w, h);
    g.beginPath(); g.arc(x, y, r.id === current?.id ? 9 : 6, 0, Math.PI * 2);
    g.fillStyle = r.id === current?.id ? '#ffd27a' : unlocked ? '#e8c77a' : '#555';
    g.fill();
    g.strokeStyle = '#1a1006'; g.lineWidth = 2; g.stroke();
    g.font = '14px Georgia';
    g.fillStyle = unlocked ? '#fff3d8' : '#8a8a8a';
    const [ox, oy] = LABEL_OFFSET[r.id] || [10, 4];
    g.fillText(unlocked ? r.title.split(',')[0] : '???', x + ox, y + oy);
  }
}

export function mapHitTest(regions, state, nx, ny) {
  let best = null, bestD = 0.03;
  for (const r of regions) {
    if (!state.data.unlockedRegions.includes(r.id)) continue;
    const [x, y] = proj(GEO[r.id], 1, 1);
    const d = Math.hypot(x - nx, (y - ny) * 0.6);
    if (d < bestD) { best = r.id; bestD = d; }
  }
  return best;
}
