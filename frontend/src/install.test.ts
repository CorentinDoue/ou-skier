import { describe, expect, it } from 'vitest';
import {
  installBrowser,
  parseInstallMemory,
  shouldOffer,
  type InstallBrowser,
} from './install';

const IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)';
const ANDROID = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36';
const MAC =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15';

describe('installBrowser', () => {
  it.each<[string, string, InstallBrowser]>([
    [
      'Safari',
      `${IPHONE} Version/26.0 Mobile/15E148 Safari/604.1`,
      'ios-safari',
    ],
    [
      'Chrome',
      `${IPHONE} CriOS/143.0.0.0 Mobile/15E148 Safari/604.1`,
      'ios-chrome',
    ],
    [
      'Firefox',
      `${IPHONE} FxiOS/146.0 Mobile/15E148 Safari/604.1`,
      'ios-firefox',
    ],
    [
      'Edge',
      `${IPHONE} Version/26.0 EdgiOS/143.0 Mobile/15E148 Safari/604.1`,
      'ios-other',
    ],
    ['Instagram', `${IPHONE} Mobile/15E148 Instagram 400.0`, 'ios-embedded'],
    ['une vue web', `${IPHONE} Mobile/15E148`, 'ios-embedded'],
    [
      'Chrome Android',
      `${ANDROID} (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36`,
      'android-chromium',
    ],
    [
      'Samsung',
      `${ANDROID} (KHTML, like Gecko) SamsungBrowser/29.0 Chrome/136.0.0.0 Mobile Safari/537.36`,
      'android-samsung',
    ],
    [
      'Firefox Android',
      'Mozilla/5.0 (Android 15; Mobile; rv:146.0) Gecko/146.0 Firefox/146.0',
      'android-firefox',
    ],
    [
      'une vue web Android',
      'Mozilla/5.0 (Linux; Android 15; Pixel 9 Build/X; wv) AppleWebKit/537.36 Version/4.0 Chrome/143.0.0.0 Mobile Safari/537.36',
      'android-embedded',
    ],
  ])('reconnaît %s', (_name, userAgent, expected) => {
    expect(installBrowser(userAgent, 5)).toBe(expected);
  });

  it('distingue l’iPad du Mac par son écran tactile', () => {
    expect(installBrowser(MAC, 5)).toBe('ios-safari');
    expect(installBrowser(MAC, 0)).toBeUndefined();
  });
});

describe('parseInstallMemory', () => {
  it('compte une mémoire absente ou illisible pour une première visite', () => {
    const first = { firstVisit: '2026-12-27', offered: false };
    for (const stored of [null, '{', '{}', '{"firstVisit":3}']) {
      expect(parseInstallMemory(stored, '2026-12-27')).toEqual(first);
    }
  });
});

describe('shouldOffer', () => {
  const chrome = { browser: 'ios-chrome', canPrompt: false } as const;
  const memory = { firstVisit: '2026-12-26', offered: false };

  it('attend un autre jour que la première visite', () => {
    expect(shouldOffer(memory, '2026-12-26', chrome)).toBe(false);
    expect(shouldOffer(memory, '2026-12-27', chrome)).toBe(true);
  });

  it('ne propose qu’une fois', () => {
    expect(
      shouldOffer({ ...memory, offered: true }, '2027-01-15', chrome),
    ).toBe(false);
  });

  it('se tait là où il n’y a rien à installer', () => {
    for (const browser of [
      undefined,
      'ios-embedded',
      'android-embedded',
    ] as const) {
      expect(
        shouldOffer(memory, '2026-12-27', { browser, canPrompt: true }),
      ).toBe(false);
    }
  });

  it('attend le bouton de Chrome sur Android', () => {
    const browser = 'android-chromium';
    expect(
      shouldOffer(memory, '2026-12-27', { browser, canPrompt: false }),
    ).toBe(false);
    expect(
      shouldOffer(memory, '2026-12-27', { browser, canPrompt: true }),
    ).toBe(true);
  });
});
