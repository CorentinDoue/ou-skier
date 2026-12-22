import { describe, expect, it } from 'vitest';
import { crestPaths, type CrestMoment } from './crest';

/** Des créneaux et des jours mêlés, les premiers déjà passés. */
const moments = (scores: (number | undefined)[], past = 0): CrestMoment[] =>
  scores.map((score, index) => ({
    width: index % 2 ? 56 : 52,
    score,
    past: index < past,
  }));

/** Points de la ligne de neige, au-dessus des cases. */
const ridge = (list: CrestMoment[]): { x: number; y: number }[] => {
  const paths = crestPaths(list)!;
  return paths.snow
    .slice(1)
    .split('V')[0]!
    .split('L')
    .map((pair) => pair.split(' ').map(Number))
    .map(([x, y]) => ({ x: x!, y: y! }))
    .filter(({ x }) => x > 0 && x < paths.width);
};

/** Hauteur de chaque sommet, au milieu de sa case. */
const summits = (scores: (number | undefined)[]): number[] => {
  const list = moments(scores);
  const line = ridge(list);
  let end = 0;
  return list.map(({ width }) => {
    end += width;
    return line.find(({ x }) => x === end - width / 2)!.y;
  });
};

const commands = (path: string | undefined): string | undefined =>
  path?.replace(/[^MLZHV]/g, '');

describe('crestPaths', () => {
  it('met la meilleure note en haut, la moins bonne en bas', () => {
    const [best, worst] = summits([90, 40, 70]);
    expect([best, worst]).toEqual([3, 19]);
    expect(summits([0, 100])).toEqual([19, 3]);
  });

  it('ne fait pas une montagne de deux points d’écart', () => {
    expect(Math.max(...summits([97, 98, 99]))).toBeLessThanOrEqual(5);
  });

  it('laisse en plaine une période où rien ne vaut la sortie', () => {
    expect(summits([20, 30])).toEqual([19, 15]);
  });

  it('met un moment sans note au fond de la vallée, sans bouger les autres', () => {
    const [a, b, , d] = summits([90, 40, 70, 80]);
    expect(summits([90, 40, undefined, 80])).toEqual([a, b, 22, d]);
  });

  it('garde le même nombre de points quelles que soient les notes', () => {
    const one = crestPaths(moments([90, 40, 70, 80], 2))!;
    const other = crestPaths(moments([10, undefined, 99, 3], 2))!;
    expect(commands(one.snow)).toBe(commands(other.snow));
    expect(commands(one.past)).toBe(commands(other.past));
    expect(commands(one.shade)).toBe(commands(other.shade));
  });

  it('dessine une plaine sans aucune note, et rien sans moment', () => {
    expect(summits([undefined, undefined])).toEqual([22, 22]);
    const paths = crestPaths(moments([undefined, undefined], 1));
    expect(JSON.stringify(paths)).not.toMatch(/NaN|Infinity/);
    expect(crestPaths([])).toBeUndefined();
  });

  it('ne voile que les moments passés', () => {
    expect(crestPaths(moments([50, 60]))!.past).toBeUndefined();
    const { past, snow } = crestPaths(moments([50, 60, 70], 1))!;
    // Jusqu'au col qui suit : la largeur de la première case.
    expect(past).toMatch(/L52 [\d.]+V56/);
    expect(snow.startsWith(past!.split('V')[0]!)).toBe(true);
  });

  it('ne descend jamais sur une pastille, qui commence à 25', () => {
    // Suite fixe de notes, avec des trous : même tirage à chaque passage.
    let seed = 7;
    const random = (): number => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    for (let round = 0; round < 500; round += 1) {
      const scores = Array.from({ length: 12 }, () =>
        random() < 0.15 ? undefined : Math.round(random() * 100),
      );
      for (const { y } of ridge(moments(scores))) {
        expect(y).toBeGreaterThanOrEqual(3);
        expect(y).toBeLessThanOrEqual(22);
      }
    }
  });
});
