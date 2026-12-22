// Navegação das vilas: grade de 1,1 m preenchida só onde alguém precisa passar, caminhos por A* e atalhos em linha reta.
// Os pedidos entram numa fila com orçamento por quadro, para a multidão nunca engasgar o jogo.
const CELL = 1.1, FREE = 1, WALL = 2, R = 0.46;

export class Nav {
  constructor(world, x, z, radius) {
    this.world = world; this.n = Math.ceil(radius * 2 / CELL); this.x0 = x - this.n * CELL / 2; this.z0 = z - this.n * CELL / 2;
    const N = this.n * this.n; this.kind = new Uint8Array(N); this.h = new Float32Array(N); this.g = new Float32Array(N); this.from = new Int32Array(N); this.mark = new Uint32Array(N); this.done = new Uint32Array(N); this.stamp = 0;
    this.queue = []; this.heap = []; this.key = new Float32Array(N); this.busy = new Uint8Array(N);
  }
  has(x, z) { const i = (x - this.x0) / CELL, j = (z - this.z0) / CELL; return i > 1 && j > 1 && i < this.n - 2 && j < this.n - 2; }
  index(x, z) { return Math.floor((z - this.z0) / CELL) * this.n + Math.floor((x - this.x0) / CELL); }
  center(k) { return [this.x0 + (k % this.n + 0.5) * CELL, this.z0 + (Math.floor(k / this.n) + 0.5) * CELL]; }
  // Carro parado ocupa células até sair. Devolve a lista para desfazer.
  block(circles, R2 = 0.5) {
    const out = []; for (const q of circles) { const n = Math.ceil((q.r + R2) / CELL), c = this.index(q.x, q.z); for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { const k = c + i + j * this.n; if (k < 0 || k >= this.busy.length) continue; const [x, z] = this.center(k); if (Math.hypot(x - q.x, z - q.z) < q.r + R2) { this.busy[k]++; out.push(k); } } }
    return () => { for (const k of out) this.busy[k]--; };
  }
  free(k) {
    if (this.busy[k]) return false;
    if (this.kind[k]) return this.kind[k] === FREE;
    const [x, z] = this.center(k), g = this.world.groundAt(x, z), [a, b] = this.world.resolve(x, z, R, 'nav');
    this.h[k] = g.h; const ok = !g.deep && Math.abs(a - x) + Math.abs(b - z) < 0.02; this.kind[k] = ok ? FREE : WALL; return ok;
  }
  near(x, z, max = 4) { // célula livre mais próxima
    const k = this.index(x, z); if (this.free(k)) return k; let best = -1, bd = 1e9;
    for (let r = 1; r <= max && best < 0; r++) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) if (Math.max(Math.abs(i), Math.abs(j)) === r) { const q = k + i + j * this.n; if (q < 0 || q >= this.kind.length || !this.free(q)) continue; const [a, b] = this.center(q), d = (a - x) ** 2 + (b - z) ** 2; if (d < bd) { bd = d; best = q; } }
    return best;
  }
  clear(ax, az, bx, bz) { // linha reta livre?
    const L = Math.hypot(bx - ax, bz - az), n = Math.ceil(L / 0.5); let h = null;
    for (let i = 0; i <= n; i++) { const t = n ? i / n : 0, k = this.index(ax + (bx - ax) * t, az + (bz - az) * t); if (!this.free(k)) return false; if (h !== null && Math.abs(this.h[k] - h) > 0.8) return false; h = this.h[k]; }
    return true;
  }
  push(k, f) { const H = this.heap; this.key[k] = f; let i = H.push(k) - 1; while (i > 0) { const p = (i - 1) >> 1; if (this.key[H[p]] <= f) break; H[i] = H[p]; i = p; } H[i] = k; }
  pop() { const H = this.heap, top = H[0], last = H.pop(); if (H.length) { const f = this.key[last]; let i = 0; for (;;) { let c = i * 2 + 1; if (c >= H.length) break; if (c + 1 < H.length && this.key[H[c + 1]] < this.key[H[c]]) c++; if (this.key[H[c]] >= f) break; H[i] = H[c]; i = c; } H[i] = last; } return top; }

  // Caminho até o ponto: lista de [x, z], ou nulo se não há
  find(ax, az, bx, bz, limit = 9000) {
    if (!this.has(ax, az) || !this.has(bx, bz)) return null;
    if (this.clear(ax, az, bx, bz)) return [[bx, bz]];
    const a = this.near(ax, az), b = this.near(bx, bz); if (a < 0 || b < 0) return null;
    const n = this.n, S = ++this.stamp, bi = b % n, bj = Math.floor(b / n), est = k => { const i = Math.abs(k % n - bi), j = Math.abs(Math.floor(k / n) - bj); return Math.max(i, j) + 0.414 * Math.min(i, j); };
    this.heap.length = 0; this.g[a] = 0; this.mark[a] = S; this.from[a] = -1; this.push(a, est(a)); let left = limit, ok = false;
    while (this.heap.length && left-- > 0) {
      const k = this.pop(); if (this.done[k] === S) continue; this.done[k] = S; if (k === b) { ok = true; break; }
      const i = k % n, j = Math.floor(k / n); if (i < 1 || j < 1 || i > n - 2 || j > n - 2) continue;
      for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
        if (!di && !dj) continue; const q = k + di + dj * n; if (this.done[q] === S || !this.free(q) || Math.abs(this.h[q] - this.h[k]) > 0.8) continue;
        if (di && dj && (!this.free(k + di) || !this.free(k + dj * n))) continue;             // não corta quina de parede
        const g = this.g[k] + (di && dj ? 1.414 : 1); if (this.mark[q] === S && g >= this.g[q]) continue;
        this.mark[q] = S; this.g[q] = g; this.from[q] = k; this.push(q, g + est(q) * 1.02);
      }
    }
    if (!ok) return null;
    const raw = []; for (let k = b; k >= 0; k = this.from[k]) raw.push(this.center(k)); raw.reverse(); if (this.free(this.index(bx, bz))) raw.push([bx, bz]);
    const out = []; let p = [ax, az], i = 0; while (i < raw.length) { let j = Math.min(raw.length - 1, i + 14); while (j > i && !this.clear(p[0], p[1], raw[j][0], raw[j][1])) j--; out.push(p = raw[j]); i = j + 1; }
    return out;
  }
  ask(ax, az, bx, bz, cb) { this.queue.push([ax, az, bx, bz, cb]); }
  run(ms = 1.2) { if (!this.queue.length) return; const t = performance.now(); do { const [ax, az, bx, bz, cb] = this.queue.shift(); cb(this.find(ax, az, bx, bz)); } while (this.queue.length && performance.now() - t < ms); }
}
