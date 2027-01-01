import {renderToStaticMarkup} from 'react-dom/server';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {WORKSPACE_TABS, formatRelativeMinutes} from '../components/AppShell';
import {BrandMark, ICON_NAMES, Icon, type IconName} from '../components/ui/Icon';
import {
  EmptyState,
  KbdHint,
  PopoverMenu,
  SectionHeader,
  SegmentedControl,
  SlideDrawer,
  StatusDot,
} from '../components/ui/Primitives';
import {
  COLOR_MODE_LABELS,
  STORAGE_KEYS,
  VALID_COLOR_MODES,
  getNextColorMode,
  getThemeColorMetaHex,
  isValidColorMode,
  readBootPrefs,
  resolveInitialColorMode,
  writeBootPrefs,
} from '../utils/storageEngine';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? (store.get(key) as string) : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

const REQUIRED_WAVE1_ICONS: readonly IconName[] = [
  'home',
  'compass',
  'graduation',
  'inbox',
  'sparkles',
  'search',
  'cloud',
  'cloudOff',
  'refresh',
  'alertTriangle',
  'check',
  'checkCircle',
  'x',
  'plus',
  'minus',
  'history',
  'download',
  'upload',
  'settings',
  'user',
  'sun',
  'moon',
  'panelLeft',
  'chevronRight',
  'chevronDown',
  'arrowUpRight',
  'externalLink',
  'calendar',
  'filter',
  'sliders',
  'copy',
  'trash',
  'edit',
  'star',
  'layers',
  'briefcase',
  'building',
  'microscope',
  'bookOpen',
  'clock',
  'shield',
  'key',
  'printer',
  'fileText',
  'link',
  'target',
  'gitBranch',
  'zap',
  'info',
  'moreHorizontal',
  'folder',
];

describe('v11.0 Wave 1 — Obsidian Dark First Theme, Monochrome Icons, Primitives & Zero-Emoji Guard', () => {
  let mockStorage: Storage;

  beforeEach(() => {
    mockStorage = createMemoryStorage();
    vi.stubGlobal('localStorage', mockStorage);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('boots in Crystal-Clarity Dark mode by default and persists/restores all 3 theme modes cleanly', () => {
    // New user (no storage) -> dark default
    expect(resolveInitialColorMode()).toBe('dark');
    expect(VALID_COLOR_MODES).toEqual(['dark', 'dark-soft', 'light']);
    expect(COLOR_MODE_LABELS).toEqual({
      dark: '다크 · 선명',
      'dark-soft': '다크 · 소프트',
      light: '라이트',
    });

    // 3-mode cycle & theme-color meta hex verification
    expect(getNextColorMode('dark')).toBe('dark-soft');
    expect(getNextColorMode('dark-soft')).toBe('light');
    expect(getNextColorMode('light')).toBe('dark');
    expect(getThemeColorMetaHex('dark')).toBe('#121316');
    expect(getThemeColorMetaHex('dark-soft')).toBe('#141418');
    expect(getThemeColorMetaHex('light')).toBe('#F2F4F7');
    expect(isValidColorMode('dark-soft')).toBe(true);
    expect(isValidColorMode('invalid')).toBe(false);

    // Legacy explicit light preference in profile is respected (100% backward compatible)
    mockStorage.setItem(
      STORAGE_KEYS.profile,
      JSON.stringify({major: '전자공학과', _uiPrefs: {colorMode: 'light'}}),
    );
    expect(resolveInitialColorMode()).toBe('light');

    // Profile dark-soft preference is respected when boot prefs are absent
    mockStorage.setItem(
      STORAGE_KEYS.profile,
      JSON.stringify({major: '전자공학과', _uiPrefs: {colorMode: 'dark-soft'}}),
    );
    expect(resolveInitialColorMode()).toBe('dark-soft');

    // Unknown/corrupted profile theme falls back safely to 'dark'
    mockStorage.setItem(
      STORAGE_KEYS.profile,
      JSON.stringify({major: '전자공학과', _uiPrefs: {colorMode: 'legacy-unknown'}}),
    );
    expect(resolveInitialColorMode()).toBe('dark');

    // Explicit boot prefs override profile across all 3 modes
    writeBootPrefs({colorMode: 'dark-soft', sidebarCollapsed: true});
    expect(resolveInitialColorMode()).toBe('dark-soft');
    expect(readBootPrefs()).toEqual({colorMode: 'dark-soft', sidebarCollapsed: true});

    writeBootPrefs({colorMode: 'dark', sidebarCollapsed: true});
    expect(resolveInitialColorMode()).toBe('dark');
    expect(readBootPrefs()).toEqual({colorMode: 'dark', sidebarCollapsed: true});

    writeBootPrefs({colorMode: 'light', sidebarCollapsed: false});
    expect(resolveInitialColorMode()).toBe('light');
    expect(readBootPrefs()).toEqual({colorMode: 'light', sidebarCollapsed: false});
  });

  it('enforces Crystal-Clarity high-contrast tokens, zero ghost 0.06 borders, and 3-mode FOUC sync', async () => {
    const fsMod = (await import(/* @vite-ignore */ 'node:' + 'fs')) as {
      readFileSync: (filePath: string, encoding: string) => string;
    };
    const urlMod = (await import(/* @vite-ignore */ 'node:' + 'url')) as {
      fileURLToPath: (url: string | URL) => string;
    };
    const pathMod = (await import(/* @vite-ignore */ 'node:' + 'path')) as {
      resolve: (...segs: string[]) => string;
      dirname: (p: string) => string;
      join: (...segs: string[]) => string;
    };
    const currentDir = pathMod.dirname(urlMod.fileURLToPath(import.meta.url));
    const rootDir = pathMod.resolve(currentDir, '../..');

    const tokensCss = fsMod.readFileSync(
      pathMod.join(rootDir, 'src/styles/design-tokens.css'),
      'utf8',
    );
    const indexHtml = fsMod.readFileSync(pathMod.join(rootDir, 'index.html'), 'utf8');
    const printCss = fsMod.readFileSync(pathMod.join(rootDir, 'src/styles/print.css'), 'utf8');

    // Crystal-Clarity Dark core tokens
    expect(tokensCss).toContain('--os-bg-canvas: #121316');
    expect(tokensCss).toContain('--os-bg-elevated: #20232B');
    expect(tokensCss).toContain('--os-border-hairline: #2B2F3A');
    expect(tokensCss).toContain('--os-border-default: #363B49');
    expect(tokensCss).toContain('--os-border-strong: #4B5266');
    expect(tokensCss).toContain('--os-ink-primary: #F4F5F7');
    expect(tokensCss).toContain('--os-ink-body: #D2D6DF');
    expect(tokensCss).toContain('--os-ink-muted: #9DA5B4');
    // Zero ghost transparent border regression
    expect(tokensCss).not.toContain('--os-border-hairline: rgba(255, 255, 255, 0.06)');
    // All 3 theme blocks present
    expect(tokensCss).toContain("html[data-theme='dark']");
    expect(tokensCss).toContain("html[data-theme='dark-soft']");
    expect(tokensCss).toContain("html[data-theme='light']");

    // FOUC boot script & print stylesheet support dark-soft
    expect(indexHtml).toContain("html[data-theme='dark-soft']");
    expect(indexHtml).toContain("m === 'dark-soft'");
    expect(printCss).toContain("html[data-theme='dark-soft']");
  });

  it('provides all 51+ monochrome geometric SVG icons with consistent stroke geometry', () => {
    expect(ICON_NAMES.length).toBeGreaterThanOrEqual(51);

    for (const req of REQUIRED_WAVE1_ICONS) {
      expect(ICON_NAMES).toContain(req);
    }

    for (const name of ICON_NAMES) {
      const html = renderToStaticMarkup(<Icon name={name} size={18} strokeWidth={1.5} />);
      expect(html).toContain('viewBox="0 0 24 24"');
      expect(html).toContain('stroke="currentColor"');
      expect(html).toContain('fill="none"');
      expect(html).toContain('aria-hidden="true"');
      expect(html).toMatch(/<(path|circle|rect|polygon)/);
    }

    const labeledHtml = renderToStaticMarkup(<Icon name="cloud" aria-label="동기화 상태" />);
    expect(labeledHtml).toContain('role="img"');
    expect(labeledHtml).toContain('aria-label="동기화 상태"');

    const brandHtml = renderToStaticMarkup(<BrandMark size={20} />);
    expect(brandHtml).toContain('<svg');
    expect(brandHtml).toContain('viewBox="0 0 24 24"');
  });

  it('renders all Wave 1 shared UI primitives cleanly for Wave 2 reuse', () => {
    const dotHtml = renderToStaticMarkup(<StatusDot tone="success" pulse label="동기화됨" />);
    expect(dotHtml).toContain('data-tone="success"');
    expect(dotHtml).toContain('is-pulse');

    const kbdHtml = renderToStaticMarkup(<KbdHint keys={['⌘', 'K']} />);
    expect(kbdHtml).toContain('os-kbd-group');
    expect(kbdHtml).toContain('<kbd class="os-kbd">⌘</kbd>');

    const segHtml = renderToStaticMarkup(
      <SegmentedControl
        ariaLabel="모드 선택"
        value="a"
        onChange={() => {}}
        options={[
          {value: 'a', label: '옵션 A', icon: 'layers', count: 3},
          {value: 'b', label: '옵션 B'},
        ]}
      />,
    );
    expect(segHtml).toContain('role="tablist"');
    expect(segHtml).toContain('aria-selected="true"');
    expect(segHtml).toContain('os-seg-count');

    const headerHtml = renderToStaticMarkup(
      <SectionHeader title="테스트 섹션" meta="5건" icon="sliders" actions={<button>추가</button>} />,
    );
    expect(headerHtml).toContain('테스트 섹션');
    expect(headerHtml).toContain('5건');

    const emptyHtml = renderToStaticMarkup(
      <EmptyState
        icon="inbox"
        title="항목이 없습니다"
        description="새 항목을 추가하세요."
        action={{label: '추가하기', icon: 'plus', onClick: () => {}}}
      />,
    );
    expect(emptyHtml).toContain('항목이 없습니다');
    expect(emptyHtml).toContain('추가하기');

    expect(
      renderToStaticMarkup(
        <SlideDrawer isOpen={false} onClose={() => {}} title="숨김">
          내용
        </SlideDrawer>,
      ),
    ).toBe('');

    const openDrawerHtml = renderToStaticMarkup(
      <SlideDrawer isOpen onClose={() => {}} title="인스펙터" subtitle="세부 정보">
        <div>본문</div>
      </SlideDrawer>,
    );
    expect(openDrawerHtml).toContain('role="dialog"');
    expect(openDrawerHtml).toContain('os-no-print');
    expect(openDrawerHtml).toContain('인스펙터');

    const popoverHtml = renderToStaticMarkup(
      <PopoverMenu
        ariaLabel="메뉴"
        trigger={({toggle, triggerId}) => (
          <button id={triggerId} type="button" onClick={toggle}>
            열기
          </button>
        )}
      >
        <div>항목</div>
      </PopoverMenu>,
    );
    expect(popoverHtml).toContain('os-popover-root');
    expect(popoverHtml).toContain('열기');
  });

  it('defines all 5 workspace tabs with numeric shortcuts 1-5 and formats relative timestamps', () => {
    expect(WORKSPACE_TABS).toHaveLength(5);
    expect(WORKSPACE_TABS.map((t) => t.shortcut)).toEqual(['1', '2', '3', '4', '5']);
    const base = Date.parse('2027-01-01T12:00:00Z');
    expect(formatRelativeMinutes(null, base)).toBe('방금 전');
    expect(formatRelativeMinutes('2027-01-01T11:59:30Z', base)).toBe('방금 전');
    expect(formatRelativeMinutes('2027-01-01T11:45:00Z', base)).toBe('15분 전');
    expect(formatRelativeMinutes('2027-01-01T09:00:00Z', base)).toBe('3시간 전');
    expect(formatRelativeMinutes('2026-12-30T12:00:00Z', base)).toBe('2일 전');
  });

  it('keeps Wave 1 shell, palette, and all modals 100% free of UI emojis and double arrows', async () => {
    const fsMod = (await import(/* @vite-ignore */ 'node:' + 'fs')) as {
      readFileSync: (filePath: string, encoding: string) => string;
    };
    const urlMod = (await import(/* @vite-ignore */ 'node:' + 'url')) as {
      fileURLToPath: (url: string | URL) => string;
    };
    const pathMod = (await import(/* @vite-ignore */ 'node:' + 'path')) as {
      resolve: (...segs: string[]) => string;
      dirname: (p: string) => string;
      join: (...segs: string[]) => string;
    };
    const currentDir = pathMod.dirname(urlMod.fileURLToPath(import.meta.url));
    const rootDir = pathMod.resolve(currentDir, '../..');
    const wave1Files = [
      'src/App.tsx',
      'src/components/AppShell.tsx',
      'src/components/AppHeader.tsx',
      'src/components/CommandPalette.tsx',
      'src/components/PrintSheet.tsx',
      'src/components/ui/Icon.tsx',
      'src/components/ui/Primitives.tsx',
      'src/components/modals/BackupDiffModal.tsx',
      'src/components/modals/CalendarModal.tsx',
      'src/components/modals/CloudSyncModal.tsx',
      'src/components/modals/CourseCaptureModal.tsx',
      'src/components/modals/DualAiBridgeModal.tsx',
      'src/components/modals/LabMailModal.tsx',
      'src/components/modals/ProfileModal.tsx',
      'src/components/modals/SnapshotRollbackModal.tsx',
      'src/components/modals/StarEditModal.tsx',
      'src/components/modals/TrackModal.tsx',
      'src/features/activity/ActivityClipperModal.tsx',
      'src/features/academy/syllabus/LabQuickInfoModal.tsx',
      'src/features/academy/syllabus/SyllabusManualModal.tsx',
    ];

    const emojiRegex = /[\p{Extended_Pictographic}]/u;
    for (const relPath of wave1Files) {
      const content = fsMod.readFileSync(pathMod.join(rootDir, relPath), 'utf8');
      expect(emojiRegex.test(content), `Unexpected emoji found in ${relPath}`).toBe(false);
    }

    // Verify CloudSyncModal top links never contain literal arrow glyphs alongside external link icon
    const cloudModalSrc = fsMod.readFileSync(
      pathMod.join(rootDir, 'src/components/modals/CloudSyncModal.tsx'),
      'utf8',
    );
    expect(cloudModalSrc).not.toContain('↗');
    expect(cloudModalSrc).toContain('name="externalLink"');
  });
});
