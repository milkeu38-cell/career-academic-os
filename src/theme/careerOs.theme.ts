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
    neutral: '#5A6577',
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
    // v13.0 Crystal-Clarity High-Legibility Dark (default) & Toss/Apple Crisp Light
    '--color-background-body': ['#F2F4F7', '#121316'],
    '--color-background-surface': ['#FFFFFF', '#1A1C22'],
    '--color-background-card': ['#FFFFFF', '#20232B'],
    '--color-background-popover': ['#FFFFFF', '#20232B'],
    '--color-background-muted': ['#EAECEF', '#282C36'],
    '--color-accent': ['#2563EB', '#4F92FF'],
    '--color-on-accent': ['#FFFFFF', '#FFFFFF'],
    '--color-accent-muted': ['rgba(37, 99, 235, 0.11)', 'rgba(79, 146, 255, 0.18)'],
    '--color-text-accent': ['#1D4ED8', '#85B6FF'],
    '--color-icon-accent': ['#2563EB', '#4F92FF'],
    '--color-info': ['#0284C7', '#60A5FA'],
    '--color-info-muted': ['rgba(2, 132, 199, 0.12)', 'rgba(96, 165, 250, 0.17)'],
    '--color-text-info': ['#0284C7', '#60A5FA'],
    '--color-success': ['#059669', '#4ADE80'],
    '--color-on-success': ['#FFFFFF', '#121316'],
    '--color-success-muted': ['rgba(5, 150, 105, 0.12)', 'rgba(52, 211, 153, 0.17)'],
    '--color-text-success': ['#047857', '#4ADE80'],
    '--color-warning': ['#B45309', '#FCD34D'],
    '--color-warning-muted': ['rgba(217, 119, 6, 0.13)', 'rgba(251, 191, 36, 0.17)'],
    '--color-text-warning': ['#B45309', '#FCD34D'],
    '--color-error': ['#DC2626', '#FCA5A5'],
    '--color-error-muted': ['rgba(220, 38, 38, 0.12)', 'rgba(248, 113, 113, 0.18)'],
    '--color-text-error': ['#DC2626', '#FCA5A5'],
    '--color-text-primary': ['#111827', '#F4F5F7'],
    '--color-text-secondary': ['#5A6577', '#9DA5B4'],
    '--color-text-disabled': ['#7B8698', '#7E8798'],
    '--color-icon-primary': ['#334155', '#D2D6DF'],
    '--color-icon-secondary': ['#5A6577', '#9DA5B4'],
    '--color-border': ['#CFD6E0', '#363B49'],
    '--color-border-emphasized': ['#B4BECC', '#4B5266'],
    '--color-border-control': ['#B4BECC', '#4B5266'],
    '--focus-outline-color': ['#2563EB', '#4F92FF'],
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
