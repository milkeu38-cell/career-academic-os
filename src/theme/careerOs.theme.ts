import {themePalette} from '@astryxdesign/core/palette';
import {defineTheme} from '@astryxdesign/core/theme';
import {neutralTheme} from '@astryxdesign/theme-neutral';

export const careerOsTheme = defineTheme({
  name: 'career-os',
  extends: neutralTheme,
  palette: themePalette({
    accent: '#5B3FD9',
    success: '#0E7A73',
    warning: '#B45309',
    danger: '#BE123C',
    info: '#4529B8',
    neutral: '#5E657D',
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
    // 60-30-10 Career & Academic OS Identity (Slate Mist · Crisp White · Royal Indigo · Sage Mint)
    '--color-background-body': ['#EEF0F6', '#11131A'],
    '--color-background-surface': ['#F7F8FC', '#191C26'],
    '--color-background-card': ['#FFFFFF', '#1F2330'],
    '--color-background-popover': ['#FFFFFF', '#262B3B'],
    '--color-accent': ['#5B3FD9', '#7C63F0'],
    '--color-on-accent': ['#FFFFFF', '#FFFFFF'],
    '--color-accent-muted': ['#ECE8FA', 'rgba(124, 99, 240, 0.22)'],
    '--color-text-accent': ['#4529B8', '#B4A5FA'],
    '--color-icon-accent': ['#5B3FD9', '#9F8DF7'],
    '--color-success': ['#0E7A73', '#129E95'],
    '--color-on-success': ['#FFFFFF', '#FFFFFF'],
    '--color-success-muted': ['#E6F6F5', 'rgba(18, 158, 149, 0.22)'],
    '--color-text-success': ['#0E7A73', '#4FD1C5'],
    '--color-text-primary': ['#171923', '#EEF0F6'],
    '--color-text-secondary': ['#5E657D', '#A0A8C0'],
    '--color-border': ['#E1E5F0', '#2E3448'],
  },
});

export default careerOsTheme;
