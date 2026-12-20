import { NeonTheme } from '../types/visualizer';

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      default:
        h = (rn - gn) / d + 4;
        break;
    }
    h *= 60;
  }
  return [h, s, l];
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const hn = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((hn / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;

  if (hn < 60) [r, g, b] = [c, x, 0];
  else if (hn < 120) [r, g, b] = [x, c, 0];
  else if (hn < 180) [r, g, b] = [0, c, x];
  else if (hn < 240) [r, g, b] = [0, x, c];
  else if (hn < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];

  return [
    Math.round((r + m) * 255),
    Math.round((g + m) * 255),
    Math.round((b + m) * 255),
  ];
}

function rgbToHex([r, g, b]: [number, number, number]): string {
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

function hueDistance(h1: number, h2: number): number {
  const d = Math.abs(h1 - h2) % 360;
  return d > 180 ? 360 - d : d;
}

/**
 * Extracts a harmonious modern-flat color theme directly from an album cover URL
 * using hue-bucket quantization on an offscreen 48x48 sample canvas.
 */
export function extractCoverTheme(
  imageUrl: string,
  fallbackTheme: NeonTheme
): Promise<NeonTheme> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';

    img.onload = () => {
      try {
        const size = 48;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          resolve({ ...fallbackTheme, id: 'cover', name: '跟随封面', subtitle: '自动提取封面主色调' });
          return;
        }

        ctx.drawImage(img, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);

        // 18 hue buckets (20 deg each) for accurate vibrant color clustering
        const bucketCount = 18;
        const buckets = Array.from({ length: bucketCount }, () => ({
          weight: 0,
          hSin: 0,
          hCos: 0,
          sSum: 0,
          lSum: 0,
        }));

        for (let i = 0; i < data.length; i += 4) {
          const a = data[i + 3];
          if (a < 180) continue;
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];

          const [h, s, l] = rgbToHsl(r, g, b);
          // Skip muddy darks and near-white highlights
          if (l < 0.14 || l > 0.9 || s < 0.16) continue;

          // Favor vibrant mid-lightness tones ideal for flat dark-mode UI
          const vibrancy = s * s * (1 - Math.abs(l - 0.56) * 1.4);
          if (vibrancy <= 0.02) continue;

          const idx = Math.floor((h / 360) * bucketCount) % bucketCount;
          const rad = (h * Math.PI) / 180;
          buckets[idx].weight += vibrancy;
          buckets[idx].hSin += Math.sin(rad) * vibrancy;
          buckets[idx].hCos += Math.cos(rad) * vibrancy;
          buckets[idx].sSum += s * vibrancy;
          buckets[idx].lSum += l * vibrancy;
        }

        const ranked = buckets
          .filter((b) => b.weight > 0.25)
          .sort((a, b) => b.weight - a.weight)
          .map((b) => {
            const avgH = ((Math.atan2(b.hSin, b.hCos) * 180) / Math.PI + 360) % 360;
            const avgS = Math.min(0.88, Math.max(0.58, b.sSum / b.weight));
            const avgL = Math.min(0.68, Math.max(0.54, b.lSum / b.weight));
            return { h: avgH, s: avgS, l: avgL, weight: b.weight };
          });

        if (ranked.length === 0) {
          resolve({
            ...fallbackTheme,
            id: 'cover',
            name: '跟随封面',
            subtitle: '自动提取封面主色调',
          });
          return;
        }

        const primaryHsl = ranked[0];
        // Find a secondary hue at least 42° away for rich flat tonal contrast
        const distinctSecond = ranked.find((c) => hueDistance(c.h, primaryHsl.h) >= 42);
        const secondaryHsl = distinctSecond ?? {
          h: (primaryHsl.h + 52) % 360,
          s: Math.max(0.55, primaryHsl.s - 0.06),
          l: Math.min(0.7, primaryHsl.l + 0.04),
        };

        // Accent hue: third distinct hue or warm complementary highlight
        const distinctThird = ranked.find(
          (c) =>
            hueDistance(c.h, primaryHsl.h) >= 75 && hueDistance(c.h, secondaryHsl.h) >= 40
        );
        const accentHsl = distinctThird ?? {
          h: (primaryHsl.h + 150) % 360,
          s: Math.min(0.92, primaryHsl.s + 0.06),
          l: 0.7,
        };

        const primaryRgb = hslToRgb(primaryHsl.h, primaryHsl.s, primaryHsl.l);
        const secondaryRgb = hslToRgb(secondaryHsl.h, secondaryHsl.s, secondaryHsl.l);
        const accentRgb = hslToRgb(accentHsl.h, accentHsl.s, accentHsl.l);

        // Subtle tinted obsidian backdrop matching cover undertone
        const bgBaseRgb = hslToRgb(primaryHsl.h, 0.24, 0.045);
        const hubFillRgb = hslToRgb(primaryHsl.h, 0.22, 0.085);
        const cellBaseRgb = hslToRgb(primaryHsl.h, 0.2, 0.065);

        resolve({
          id: 'cover',
          name: '跟随封面',
          subtitle: '实时提取封面主色与点缀色',
          primary: rgbToHex(primaryRgb),
          secondary: rgbToHex(secondaryRgb),
          accent: rgbToHex(accentRgb),
          bgBase: rgbToHex(bgBaseRgb),
          hubFill: rgbToHex(hubFillRgb),
          cellBase: rgbToHex(cellBaseRgb),
          glowRgb: primaryRgb,
          secondaryRgb,
          accentRgb,
        });
      } catch {
        resolve({
          ...fallbackTheme,
          id: 'cover',
          name: '跟随封面',
          subtitle: '自动提取封面主色调',
        });
      }
    };

    img.onerror = () => {
      resolve({
        ...fallbackTheme,
        id: 'cover',
        name: '跟随封面',
        subtitle: '自动提取封面主色调',
      });
    };

    img.src = imageUrl;
  });
}
