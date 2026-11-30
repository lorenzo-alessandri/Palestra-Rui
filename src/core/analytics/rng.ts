/* Generatore casuale con seme (riproducibile nei test) e campionamenti per il modello. */
export type Rng = () => number;

/* mulberry32: veloce, 32 bit, sufficiente per simulazioni Monte Carlo */
export function makeRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function normal(rng: Rng): number {
  let u = 0;
  while (u === 0) u = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rng());
}

/* Gamma(a, 1) con il metodo di Marsaglia e Tsang */
export function gamma(rng: Rng, a: number): number {
  if (a <= 0) return 0;
  if (a < 1) {
    let u = 0;
    while (u === 0) u = rng();
    return gamma(rng, a + 1) * Math.pow(u, 1 / a);
  }
  const d = a - 1 / 3;
  const c = 1 / Math.sqrt(9 * d);
  for (;;) {
    let x: number;
    let v: number;
    do {
      x = normal(rng);
      v = 1 + c * x;
    } while (v <= 0);
    v = v * v * v;
    const u = rng();
    if (u < 1 - 0.0331 * x * x * x * x) return d * v;
    if (Math.log(u) < 0.5 * x * x + d * (1 - v + Math.log(v))) return d * v;
  }
}

export function dirichlet(rng: Rng, alpha: number[]): number[] {
  const g = alpha.map((a) => gamma(rng, a));
  const s = g.reduce((x, y) => x + y, 0);
  return s > 0 ? g.map((x) => x / s) : alpha.map(() => 1 / alpha.length);
}

/* Indice estratto secondo le probabilità p (somma 1) */
export function categorical(rng: Rng, p: readonly number[]): number {
  let u = rng();
  for (let i = 0; i < p.length - 1; i++) {
    u -= p[i];
    if (u < 0) return i;
  }
  return p.length - 1;
}

export function quantile(sorted: number[], q: number): number {
  if (!sorted.length) return NaN;
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}
