import {renderToStaticMarkup} from 'react-dom/server';
import {describe, expect, it} from 'vitest';
import {GpaArcGaugeSvg} from '../components/charts/GpaArcGaugeSvg';
import {ReadinessRadarChart} from '../components/charts/ReadinessRadarChart';
import {ICON_NAMES} from '../components/ui/Icon';
import {stripUiEmojis} from '../core/utils';
import {ELIGIBILITY_LABELS} from '../utils/careerHubHelpers';

describe('v11.0 Wave 2 — Zero-Emoji Global TSX Audit, Obsidian Precision Charts & Helper Hygiene', () => {
  it('enforces 0 emojis across every production TSX file in src/', async () => {
    const fsMod = (await import(/* @vite-ignore */ 'node:' + 'fs')) as {
      readdirSync: (dir: string, opts: {withFileTypes: true}) => Array<{name: string; isDirectory: () => boolean}>;
      readFileSync: (filePath: string, encoding: string) => string;
    };
    const urlMod = (await import(/* @vite-ignore */ 'node:' + 'url')) as {
      fileURLToPath: (url: string | URL) => string;
    };
    const pathMod = (await import(/* @vite-ignore */ 'node:' + 'path')) as {
      resolve: (...segs: string[]) => string;
      dirname: (p: string) => string;
      join: (...segs: string[]) => string;
      relative: (from: string, to: string) => string;
    };

    const currentDir = pathMod.dirname(urlMod.fileURLToPath(import.meta.url));
    const srcDir = pathMod.resolve(currentDir, '..');
    const emojiRegex = /[\p{Extended_Pictographic}]/u;
    const violations: string[] = [];

    const walk = (dir: string) => {
      for (const entry of fsMod.readdirSync(dir, {withFileTypes: true})) {
        const full = pathMod.join(dir, entry.name);
        if (entry.isDirectory()) {
          if (entry.name === '__tests__') continue;
          walk(full);
        } else if (entry.name.endsWith('.tsx')) {
          const content = fsMod.readFileSync(full, 'utf8');
          if (emojiRegex.test(content)) {
            violations.push(pathMod.relative(srcDir, full));
          }
        }
      }
    };

    walk(srcDir);
    expect(violations).toEqual([]);
  });

  it('keeps Wave 2 helper labels free of UI emojis and sanitizes data strings cleanly', () => {
    const emojiRegex = /[\p{Extended_Pictographic}]/u;
    for (const lbl of Object.values(ELIGIBILITY_LABELS)) {
      expect(emojiRegex.test(lbl)).toBe(false);
    }
    expect(stripUiEmojis('🎯 기술영업 · FAE')).toBe('기술영업 · FAE');
    expect(stripUiEmojis('📘 2학년 (2027)')).toBe('2학년 (2027)');
  });

  it('includes Wave 2 monochrome icons and renders Obsidian precision SVG charts without hardcoded hex colors', () => {
    expect(ICON_NAMES).toContain('mic');
    expect(ICON_NAMES).toContain('helpCircle');
    expect(ICON_NAMES).toContain('bookmark');
    expect(ICON_NAMES).toContain('table');
    expect(ICON_NAMES).toContain('list');

    const radarHtml = renderToStaticMarkup(
      <ReadinessRadarChart
        axes={[
          {label: '학점', value: 85},
          {label: '어학', value: 65},
          {label: '진로', value: 70},
          {label: '경험', value: 50},
          {label: '연구실', value: 60},
        ]}
      />,
    );
    expect(radarHtml).toContain('var(--os-radar-grid)');
    expect(radarHtml).toContain('var(--os-accent)');
    expect(radarHtml).toContain('stroke-width="1.5"');
    expect(radarHtml).not.toMatch(/#[0-9a-fA-F]{3,6}/);

    const gpaHtml = renderToStaticMarkup(
      <GpaArcGaugeSvg label="전체 평점" value={3.72} subText="산입 33학점" />,
    );
    expect(gpaHtml).toContain('3.72');
    expect(gpaHtml).toContain('92.2점');
    expect(gpaHtml).toContain('var(--os-warning)');
    expect(gpaHtml).not.toMatch(/#[0-9a-fA-F]{3,6}/);
  });
});
