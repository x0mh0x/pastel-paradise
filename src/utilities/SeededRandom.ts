/**
 * Small, dependency-free deterministic random source.
 *
 * Procedural assets must be reproducible from a seed so that serialized
 * snapshots, tests, and later world streaming all agree on the same geometry.
 */
export interface RandomSource {
  next(): number;
  range(min: number, max: number): number;
  integer(min: number, max: number): number;
  chance(probability: number): boolean;
  pick<T>(items: readonly T[]): T;
  fork(label: string): SeededRandom;
}

/** FNV-1a-style string hash used only for deriving deterministic seeds. */
export function hashToUint32(input: string): number {
  let hash = 2166136261;
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export class SeededRandom implements RandomSource {
  private state: number;

  constructor(seed: number | string) {
    if (typeof seed === 'string') {
      this.state = hashToUint32(seed);
    } else if (Number.isFinite(seed)) {
      this.state = seed >>> 0;
    } else {
      throw new RangeError('SeededRandom requires a finite numeric seed or a string.');
    }
  }

  /** Mulberry32: compact, fast, and good enough for art-directable variation. */
  next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let value = this.state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4_294_967_296;
  }

  range(min: number, max: number): number {
    if (!Number.isFinite(min) || !Number.isFinite(max) || max < min) {
      throw new RangeError(`Invalid random range: [${min}, ${max}]`);
    }
    return min + (max - min) * this.next();
  }

  integer(min: number, max: number): number {
    const lower = Math.ceil(min);
    const upper = Math.floor(max);
    if (!Number.isFinite(lower) || !Number.isFinite(upper) || upper < lower) {
      throw new RangeError(`Invalid integer range: [${min}, ${max}]`);
    }
    return lower + Math.floor(this.next() * (upper - lower + 1));
  }

  chance(probability: number): boolean {
    if (probability <= 0) return false;
    if (probability >= 1) return true;
    return this.next() < probability;
  }

  pick<T>(items: readonly T[]): T {
    if (items.length === 0) {
      throw new RangeError('Cannot pick from an empty collection.');
    }
    const selected = items[Math.floor(this.next() * items.length)];
    if (selected === undefined) {
      throw new RangeError('Random selection produced an empty result.');
    }
    return selected;
  }

  /** Derive an independent stream without consuming the parent stream. */
  fork(label: string): SeededRandom {
    return new SeededRandom(hashToUint32(`${this.state.toString(16)}:${label}`));
  }
}
