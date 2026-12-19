import { describe, expect, it } from 'vitest';
import { hashToUint32, SeededRandom } from '../../src/utilities/SeededRandom';

describe('SeededRandom', () => {
  it('replays the same sequence for the same seed', () => {
    const first = new SeededRandom('pastel-paradise');
    const second = new SeededRandom('pastel-paradise');
    const firstSequence = Array.from({ length: 8 }, () => first.next());
    const secondSequence = Array.from({ length: 8 }, () => second.next());

    expect(firstSequence).toEqual(secondSequence);
    expect(firstSequence.every((value) => value >= 0 && value < 1)).toBe(true);
  });

  it('produces different streams for different seeds', () => {
    const first = new SeededRandom('blossom-meadows');
    const second = new SeededRandom('whispering-woods');
    expect(first.next()).not.toBe(second.next());
    expect(hashToUint32('a')).not.toBe(hashToUint32('b'));
  });

  it('respects numeric, integer, chance, and pick bounds', () => {
    const random = new SeededRandom(42);
    for (let index = 0; index < 100; index += 1) {
      const value = random.range(-2.5, 4.5);
      expect(value).toBeGreaterThanOrEqual(-2.5);
      expect(value).toBeLessThanOrEqual(4.5);

      const integer = random.integer(2, 6);
      expect(Number.isInteger(integer)).toBe(true);
      expect(integer).toBeGreaterThanOrEqual(2);
      expect(integer).toBeLessThanOrEqual(6);
    }
    expect(random.chance(0)).toBe(false);
    expect(random.chance(1)).toBe(true);
    expect(['rose', 'lilac', 'mint']).toContain(random.pick(['rose', 'lilac', 'mint']));
    expect(() => random.pick([])).toThrow(RangeError);
  });

  it('forks independent, reproducible child streams', () => {
    const parent = new SeededRandom('island');
    const freshParent = new SeededRandom('island');
    const childA = parent.fork('petals');
    const childB = parent.fork('petals');

    expect(Array.from({ length: 5 }, () => childA.next())).toEqual(
      Array.from({ length: 5 }, () => childB.next()),
    );
    expect(parent.next()).toBe(freshParent.next());
  });

  it('rejects invalid inputs', () => {
    expect(() => new SeededRandom(Number.NaN)).toThrow(RangeError);
    expect(() => new SeededRandom(1).range(5, 1)).toThrow(RangeError);
    expect(() => new SeededRandom(1).integer(1.2, 1.8)).toThrow(RangeError);
  });
});
