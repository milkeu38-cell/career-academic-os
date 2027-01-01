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
    // v11.1 Elevated Dimmed Charcoal (Dark First) & Crisp Paper (Light)
    '--color-background-body': ['#F5F7FA', '#13161D'],
    '--color-background-surface': ['#FFFFFF', '#1A1F29'],
    '--color-background-card': ['#FFFFFF', '#212734'],
    '--color-background-popover': ['#FFFFFF', '#283040'],
    '--color-background-muted': ['#EDF1F6', '#283040'],
    '--color-accent': ['#2563EB', '#5B9BFF'],
    '--color-on-accent': ['#FFFFFF', '#FFFFFF'],
    '--color-accent-muted': ['rgba(37, 99, 235, 0.09)', 'rgba(91, 155, 255, 0.15)'],
    '--color-text-accent': ['#1D4ED8', '#82B7FF'],
    '--color-icon-accent': ['#2563EB', '#5B9BFF'],
    '--color-info': ['#0284C7', '#7DD3FC'],
    '--color-info-muted': ['rgba(2, 132, 199, 0.10)', 'rgba(56, 189, 248, 0.14)'],
    '--color-text-info': ['#0284C7', '#7DD3FC'],
    '--color-success': ['#059669', '#4ADE80'],
    '--color-on-success': ['#FFFFFF', '#13161D'],
    '--color-success-muted': ['rgba(5, 150, 105, 0.10)', 'rgba(52, 211, 153, 0.14)'],
    '--color-text-success': ['#047857', '#5EEAD4'],
    '--color-warning': ['#D97706', '#FCD34D'],
    '--color-warning-muted': ['rgba(217, 119, 6, 0.11)', 'rgba(251, 191, 36, 0.14)'],
    '--color-text-warning': ['#B45309', '#FCD34D'],
    '--color-error': ['#DC2626', '#FDA4AF'],
    '--color-error-muted': ['rgba(220, 38, 38, 0.10)', 'rgba(248, 113, 113, 0.15)'],
    '--color-text-error': ['#B91C1C', '#FDA4AF'],
    '--color-text-primary': ['#374151', '#B8C3D6'],
    '--color-text-secondary': ['#6B7280', '#8492A8'],
    '--color-text-disabled': ['#9CA3AF', '#64728A'],
    '--color-icon-primary': ['#374151', '#B8C3D6'],
    '--color-icon-secondary': ['#6B7280', '#8492A8'],
    '--color-border': ['rgba(15, 23, 42, 0.12)', 'rgba(203, 213, 225, 0.16)'],
    '--color-border-emphasized': ['rgba(15, 23, 42, 0.22)', 'rgba(203, 213, 225, 0.26)'],
    '--color-border-control': ['rgba(15, 23, 42, 0.18)', 'rgba(203, 213, 225, 0.18)'],
    '--focus-outline-color': ['#2563EB', '#5B9BFF'],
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
