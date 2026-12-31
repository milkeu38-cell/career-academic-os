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
  STORAGE_KEYS,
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

  it('boots in Obsidian Dark mode by default and respects explicit light/dark preferences', () => {
    // New user (no storage) -> dark default
    expect(resolveInitialColorMode()).toBe('dark');

    // Legacy explicit light preference in profile is respected
    mockStorage.setItem(
      STORAGE_KEYS.profile,
      JSON.stringify({major: '전자공학과', _uiPrefs: {colorMode: 'light'}}),
    );
    expect(resolveInitialColorMode()).toBe('light');

    // Explicit boot pref overrides legacy profile preference
    writeBootPrefs({colorMode: 'dark', sidebarCollapsed: true});
    expect(resolveInitialColorMode()).toBe('dark');
    expect(readBootPrefs()).toEqual({colorMode: 'dark', sidebarCollapsed: true});

    // Switching back to explicit light in boot prefs is preserved
    writeBootPrefs({colorMode: 'light', sidebarCollapsed: false});
    expect(resolveInitialColorMode()).toBe('light');
    expect(readBootPrefs()).toEqual({colorMode: 'light', sidebarCollapsed: false});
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
