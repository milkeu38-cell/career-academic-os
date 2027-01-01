import {themePalette} from '@astryxdesign/core/palette';
import {defineTheme} from '@astryxdesign/core/theme';
import {neutralTheme} from '@astryxdesign/theme-neutral';

export const careerOsTheme = defineTheme({
  name: 'career-os',
  extends: neutralTheme,
  palette: themePalette({
    accent: '#3182F6',
    success: '#059669',
    warning: '#D97706',
    danger: '#DC2626',
    info: '#3182F6',
    neutral: '#727280',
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
    // v12.0 Warm Carbon Graphite (Dark First) & Toss/Apple Light
    '--color-background-body': ['#F3F4F6', '#111114'],
    '--color-background-surface': ['#FFFFFF', '#18181D'],
    '--color-background-card': ['#FFFFFF', '#1F1F26'],
    '--color-background-popover': ['#FFFFFF', '#272730'],
    '--color-background-muted': ['#F0F1F4', '#272730'],
    '--color-accent': ['#3182F6', '#4C8DFF'],
    '--color-on-accent': ['#FFFFFF', '#FFFFFF'],
    '--color-accent-muted': ['rgba(49, 130, 246, 0.09)', 'rgba(76, 141, 255, 0.14)'],
    '--color-text-accent': ['#1B64DA', '#74A8FF'],
    '--color-icon-accent': ['#3182F6', '#4C8DFF'],
    '--color-info': ['#0284C7', '#60A5FA'],
    '--color-info-muted': ['rgba(2, 132, 199, 0.10)', 'rgba(96, 165, 250, 0.12)'],
    '--color-text-info': ['#0284C7', '#60A5FA'],
    '--color-success': ['#059669', '#34D399'],
    '--color-on-success': ['#FFFFFF', '#111114'],
    '--color-success-muted': ['rgba(5, 150, 105, 0.10)', 'rgba(52, 211, 153, 0.12)'],
    '--color-text-success': ['#047857', '#34D399'],
    '--color-warning': ['#D97706', '#FBBF24'],
    '--color-warning-muted': ['rgba(217, 119, 6, 0.11)', 'rgba(251, 191, 36, 0.13)'],
    '--color-text-warning': ['#B45309', '#FBBF24'],
    '--color-error': ['#DC2626', '#F87171'],
    '--color-error-muted': ['rgba(220, 38, 38, 0.10)', 'rgba(248, 113, 113, 0.14)'],
    '--color-text-error': ['#B91C1C', '#F87171'],
    '--color-text-primary': ['#4E5968', '#A1A1AE'],
    '--color-text-secondary': ['#8B95A1', '#727280'],
    '--color-text-disabled': ['#AEB6C1', '#555562'],
    '--color-icon-primary': ['#4E5968', '#A1A1AE'],
    '--color-icon-secondary': ['#8B95A1', '#727280'],
    '--color-border': ['rgba(15, 23, 42, 0.105)', 'rgba(255, 255, 255, 0.095)'],
    '--color-border-emphasized': ['rgba(15, 23, 42, 0.20)', 'rgba(255, 255, 255, 0.17)'],
    '--color-border-control': ['rgba(15, 23, 42, 0.16)', 'rgba(255, 255, 255, 0.13)'],
    '--focus-outline-color': ['#3182F6', '#4C8DFF'],
    // Architectural mathematical radius scale (12px floating cards, zero pill inputs)
    '--radius-inner': '4px',
    '--radius-element': '6px',
    '--radius-container': '12px',
  },
  components: {
    button: {
      base: {
        borderRadius: '6px',
      },
    },
    card: {
      base: {
        borderRadius: '12px',
      },
    },
    dialog: {
      base: {
        borderRadius: '14px',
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
