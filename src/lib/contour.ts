// 写真が無い旅の表紙に敷く、等高線風の線画。旅のslugから決まるので毎回同じ形になる。
function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** w×h の枠に、ゆがんだ同心の輪を n 本描くパス（SVG の d）を返す */
export function contours(seed: string, w = 400, h = 400, n = 13): string[] {
  const r = rng(hash(seed));
  const ph = [r() * 6.28, r() * 6.28, r() * 6.28];
  const amp = [0.16 + r() * 0.06, 0.09 + r() * 0.05, 0.05 + r() * 0.03];
  const cx = w * 0.64;
  const cy = h * 0.46;
  const out: string[] = [];
  for (let k = 0; k < n; k++) {
    const base = 22 + k * (Math.min(w, h) * 0.058);
    const pts: string[] = [];
    const steps = 96;
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      const wob = 1 + amp[0] * Math.sin(2 * a + ph[0] + k * 0.11) + amp[1] * Math.sin(3 * a + ph[1] - k * 0.07) + amp[2] * Math.sin(5 * a + ph[2] + k * 0.05);
      const rad = base * wob;
      pts.push(`${(cx + Math.cos(a) * rad * 1.15).toFixed(1)} ${(cy + Math.sin(a) * rad).toFixed(1)}`);
    }
    out.push(`M${pts.join('L')}Z`);
  }
  return out;
}
