import {themePalette} from '@astryxdesign/core/palette';
import {defineTheme} from '@astryxdesign/core/theme';
import {neutralTheme} from '@astryxdesign/theme-neutral';

export const careerOsTheme = defineTheme({
  name: 'career-os',
  extends: neutralTheme,
  palette: themePalette({
    accent: '#2563EB',
    success: '#059669',
    warning: '#D97706',
    danger: '#DC2626',
    info: '#2563EB',
    neutral: '#64748B',
    recipe: 'astryx-oklch-v2',
  }),
  typography: {
    body: {
      family: 'Pretendard Variable',
      fallbacks:
        "'Pretendard', -apple-system, BlinkMacSystemFont, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif",
    },
    heading: {
      family: 'Pretendard Variable',
      fallbacks:
        "'Pretendard', -apple-system, BlinkMacSystemFont, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif",
    },
  },
  tokens: {
    // v11.0 Obsidian Precision (Dark First) & Swiss Monochrome (Light)
    '--color-background-body': ['#F7F8FA', '#090A0D'],
    '--color-background-surface': ['#FFFFFF', '#101217'],
    '--color-background-card': ['#FFFFFF', '#15181F'],
    '--color-background-popover': ['#FFFFFF', '#1B1F28'],
    '--color-background-muted': ['#F1F3F6', '#1B1F28'],
    '--color-accent': ['#2563EB', '#4F8BFF'],
    '--color-on-accent': ['#FFFFFF', '#FFFFFF'],
    '--color-accent-muted': ['rgba(37, 99, 235, 0.09)', 'rgba(79, 139, 255, 0.12)'],
    '--color-text-accent': ['#1D4ED8', '#6BA0FF'],
    '--color-icon-accent': ['#2563EB', '#4F8BFF'],
    '--color-info': ['#2563EB', '#4F8BFF'],
    '--color-info-muted': ['rgba(37, 99, 235, 0.09)', 'rgba(79, 139, 255, 0.12)'],
    '--color-text-info': ['#1D4ED8', '#6BA0FF'],
    '--color-success': ['#059669', '#34D399'],
    '--color-on-success': ['#FFFFFF', '#090A0D'],
    '--color-success-muted': ['rgba(5, 150, 105, 0.10)', 'rgba(52, 211, 153, 0.12)'],
    '--color-text-success': ['#047857', '#34D399'],
    '--color-warning': ['#D97706', '#FBBF24'],
    '--color-warning-muted': ['rgba(217, 119, 6, 0.10)', 'rgba(251, 191, 36, 0.12)'],
    '--color-text-warning': ['#B45309', '#FBBF24'],
    '--color-error': ['#DC2626', '#F87171'],
    '--color-error-muted': ['rgba(220, 38, 38, 0.10)', 'rgba(248, 113, 113, 0.12)'],
    '--color-text-error': ['#B91C1C', '#F87171'],
    '--color-text-primary': ['#0F1419', '#F2F4F8'],
    '--color-text-secondary': ['#4B5563', '#98A0AE'],
    '--color-border': ['rgba(15, 23, 42, 0.12)', 'rgba(255, 255, 255, 0.12)'],
    '--color-border-emphasized': ['rgba(15, 23, 42, 0.20)', 'rgba(255, 255, 255, 0.20)'],
    '--color-border-control': ['rgba(15, 23, 42, 0.18)', 'rgba(255, 255, 255, 0.16)'],
    '--focus-outline-color': ['#2563EB', '#4F8BFF'],
    // Architectural mathematical radius scale (zero pill inputs)
    '--radius-inner': '4px',
    '--radius-element': '6px',
    '--radius-container': '10px',
  },
  components: {
    button: {
      base: {
        borderRadius: '6px',
      },
    },
    card: {
      base: {
        borderRadius: '10px',
      },
    },
    dialog: {
      base: {
        borderRadius: '12px',
      },
    },
    'segmented-control': {
      base: {
        borderRadius: '8px',
      },
    },
    badge: {
      base: {
        borderRadius: '4px',
      },
    },
  },
});

export default careerOsTheme;
