import React from 'react';

export const ICON_NAMES = [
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
  'chevronLeft',
  'chevronUp',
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
  'lock',
  'unlock',
  'mail',
  'paperclip',
  'smartphone',
  'laptop',
  'rotateCcw',
  'image',
  'command',
  'menu',
  'mic',
  'square',
  'helpCircle',
  'bookmark',
  'eye',
  'eyeOff',
  'award',
  'messageSquare',
  'arrowRight',
  'arrowLeft',
  'table',
  'list',
] as const;

export type IconName = (typeof ICON_NAMES)[number];

export interface IconProps {
  name: IconName;
  size?: number;
  strokeWidth?: number;
  className?: string;
  'aria-label'?: string;
}

function renderPaths(name: IconName): React.ReactNode {
  switch (name) {
    case 'home':
      return (
        <>
          <path d="M3 10.5L12 3l9 7.5" />
          <path d="M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5" />
          <path d="M9.5 21v-6.5a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1V21" />
        </>
      );
    case 'compass':
      return (
        <>
          <circle cx="12" cy="12" r="9" />
          <polygon points="15.8 8.2 13.7 13.7 8.2 15.8 10.3 10.3 15.8 8.2" />
        </>
      );
    case 'graduation':
      return (
        <>
          <path d="M2.5 9.5L12 5l9.5 4.5L12 14 2.5 9.5Z" />
          <path d="M6 11.5v5c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5v-5" />
          <path d="M21.5 9.5V15" />
        </>
      );
    case 'inbox':
      return (
        <>
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <path d="M3 13h5l2 3h4l2-3h5" />
        </>
      );
    case 'sparkles':
      return (
        <>
          <path d="M12 3l1.7 5.3L19 10l-5.3 1.7L12 17l-1.7-5.3L5 10l5.3-1.7L12 3Z" />
          <path d="M19 3v3" />
          <path d="M20.5 4.5h-3" />
          <path d="M5 17v3" />
          <path d="M6.5 18.5h-3" />
        </>
      );
    case 'search':
      return (
        <>
          <circle cx="11" cy="11" r="7" />
          <path d="M20 20l-4-4" />
        </>
      );
    case 'cloud':
      return (
        <path d="M7 18h10.5a4 4 0 0 0 .8-7.9A5.5 5.5 0 0 0 7.7 8.4 4.5 4.5 0 0 0 7 18Z" />
      );
    case 'cloudOff':
      return (
        <>
          <path d="M2 2l20 20" />
          <path d="M8.5 8.5A5.5 5.5 0 0 1 18.3 10.1a4 4 0 0 1 2.5 5.8" />
          <path d="M17 18H7a4.5 4.5 0 0 1-.8-8.9" />
        </>
      );
    case 'refresh':
      return (
        <>
          <path d="M20 11a8 8 0 0 0-14.3-4.9L4 8" />
          <path d="M4 4v4h4" />
          <path d="M4 13a8 8 0 0 0 14.3 4.9L20 16" />
          <path d="M20 20v-4h-4" />
        </>
      );
    case 'alertTriangle':
      return (
        <>
          <path d="M10.3 4.3L2.6 17.7A1.8 1.8 0 0 0 4.2 20h15.6a1.8 1.8 0 0 0 1.6-2.3L13.7 4.3a1.9 1.9 0 0 0-3.4 0Z" />
          <path d="M12 9v4.5" />
          <path d="M12 16.8h.01" />
        </>
      );
    case 'check':
      return <path d="M5 12.5l4.5 4.5L19 7.5" />;
    case 'checkCircle':
      return (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M8.5 12.2l2.3 2.3 4.7-4.8" />
        </>
      );
    case 'x':
      return (
        <>
          <path d="M6 6l12 12" />
          <path d="M18 6L6 18" />
        </>
      );
    case 'plus':
      return (
        <>
          <path d="M12 5v14" />
          <path d="M5 12h14" />
        </>
      );
    case 'minus':
      return <path d="M5 12h14" />;
    case 'history':
      return (
        <>
          <path d="M3.5 12a8.5 8.5 0 1 0 2.5-6L3.5 8.5" />
          <path d="M3.5 4v4.5H8" />
          <path d="M12 7.5V12l3 2" />
        </>
      );
    case 'download':
      return (
        <>
          <path d="M12 4v11" />
          <path d="M8 11l4 4 4-4" />
          <path d="M4 17v2a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-2" />
        </>
      );
    case 'upload':
      return (
        <>
          <path d="M12 15V4" />
          <path d="M8 8l4-4 4 4" />
          <path d="M4 17v2a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-2" />
        </>
      );
    case 'settings':
      return (
        <>
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a1.9 1.9 0 0 1-2.7 2.7l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a1.9 1.9 0 0 1-3.8 0v-.2a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a1.9 1.9 0 0 1-2.7-2.7l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a1.9 1.9 0 0 1 0-3.8h.2a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a1.9 1.9 0 1 1 2.7-2.7l.1.1a1.6 1.6 0 0 0 1.8.3h.1a1.6 1.6 0 0 0 .9-1.5V3a1.9 1.9 0 0 1 3.8 0v.2a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a1.9 1.9 0 1 1 2.7 2.7l-.1.1a1.6 1.6 0 0 0-.3 1.8v.1a1.6 1.6 0 0 0 1.5.9H21a1.9 1.9 0 0 1 0 3.8h-.2a1.6 1.6 0 0 0-1.4 1Z" />
        </>
      );
    case 'user':
      return (
        <>
          <circle cx="12" cy="8" r="3.75" />
          <path d="M5 20a7 7 0 0 1 14 0" />
        </>
      );
    case 'sun':
      return (
        <>
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2.5v2" />
          <path d="M12 19.5v2" />
          <path d="M4.9 4.9l1.4 1.4" />
          <path d="M17.7 17.7l1.4 1.4" />
          <path d="M2.5 12h2" />
          <path d="M19.5 12h2" />
          <path d="M4.9 19.1l1.4-1.4" />
          <path d="M17.7 6.3l1.4-1.4" />
        </>
      );
    case 'moon':
      return <path d="M20.2 14.5A8.2 8.2 0 1 1 9.5 3.8a6.5 6.5 0 0 0 10.7 10.7Z" />;
    case 'panelLeft':
      return (
        <>
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <path d="M9 4v16" />
        </>
      );
    case 'chevronRight':
      return <path d="M9.5 6l6 6-6 6" />;
    case 'chevronDown':
      return <path d="M6 9.5l6 6 6-6" />;
    case 'chevronLeft':
      return <path d="M14.5 6l-6 6 6 6" />;
    case 'chevronUp':
      return <path d="M6 14.5l6-6 6 6" />;
    case 'arrowUpRight':
      return (
        <>
          <path d="M7 17L17 7" />
          <path d="M8 7h9v9" />
        </>
      );
    case 'externalLink':
      return (
        <>
          <path d="M14 4h6v6" />
          <path d="M10 14L20 4" />
          <path d="M18 13v6a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h6" />
        </>
      );
    case 'calendar':
      return (
        <>
          <rect x="3.5" y="5" width="17" height="15.5" rx="2" />
          <path d="M8 3v4" />
          <path d="M16 3v4" />
          <path d="M3.5 9.5h17" />
        </>
      );
    case 'filter':
      return <path d="M3.5 5h17l-6.5 7.5V19l-4-2v-4.5L3.5 5Z" />;
    case 'sliders':
      return (
        <>
          <path d="M4 7h16" />
          <path d="M4 17h16" />
          <circle cx="9" cy="7" r="2" />
          <circle cx="15" cy="17" r="2" />
        </>
      );
    case 'copy':
      return (
        <>
          <rect x="9" y="9" width="11" height="11" rx="2" />
          <path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1" />
        </>
      );
    case 'trash':
      return (
        <>
          <path d="M4 7h16" />
          <path d="M9 7V4.5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1V7" />
          <path d="M6.5 7l1 12.5a1.5 1.5 0 0 0 1.5 1.5h6a1.5 1.5 0 0 0 1.5-1.5l1-12.5" />
          <path d="M10 11v6" />
          <path d="M14 11v6" />
        </>
      );
    case 'edit':
      return (
        <>
          <path d="M12 20h8" />
          <path d="M16.5 4.5a2.1 2.1 0 0 1 3 3L8 19l-4 1 1-4L16.5 4.5Z" />
        </>
      );
    case 'star':
      return (
        <polygon points="12 3.5 14.7 8.9 20.6 9.8 16.3 14 17.3 19.9 12 17.1 6.7 19.9 7.7 14 3.4 9.8 9.3 8.9 12 3.5" />
      );
    case 'layers':
      return (
        <>
          <polygon points="12 3 21 7.8 12 12.6 3 7.8 12 3" />
          <path d="M3 12.3l9 4.8 9-4.8" />
          <path d="M3 16.5l9 4.8 9-4.8" />
        </>
      );
    case 'briefcase':
      return (
        <>
          <rect x="3" y="7" width="18" height="13" rx="2" />
          <path d="M8.5 7V5a1.5 1.5 0 0 1 1.5-1.5h4A1.5 1.5 0 0 1 15.5 5v2" />
          <path d="M3 12h18" />
        </>
      );
    case 'building':
      return (
        <>
          <path d="M4 21V5a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v16" />
          <path d="M16 10h3a1 1 0 0 1 1 1v10" />
          <path d="M2 21h20" />
          <path d="M8 8h1" />
          <path d="M11.5 8h1" />
          <path d="M8 12h1" />
          <path d="M11.5 12h1" />
          <path d="M8 16h1" />
          <path d="M11.5 16h1" />
        </>
      );
    case 'microscope':
      return (
        <>
          <path d="M6 19.5h12" />
          <path d="M9.5 16.5h5" />
          <path d="M11 3.5l3 1.2-2.6 6.7-3-1.2L11 3.5Z" />
          <path d="M13 8.5a6.5 6.5 0 0 1 3 11" />
          <path d="M8 13h5" />
        </>
      );
    case 'bookOpen':
      return (
        <>
          <path d="M2.5 5.5A3.5 3.5 0 0 1 6 4h6v15.5a3 3 0 0 0-3-2H3.5a1 1 0 0 1-1-1v-11Z" />
          <path d="M21.5 5.5A3.5 3.5 0 0 0 18 4h-6v15.5a3 3 0 0 1 3-2h5.5a1 1 0 0 0 1-1v-11Z" />
        </>
      );
    case 'clock':
      return (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3.5 2" />
        </>
      );
    case 'shield':
      return (
        <path d="M12 3l7.5 3v5.5c0 4.6-3.1 8.2-7.5 9.5-4.4-1.3-7.5-4.9-7.5-9.5V6L12 3Z" />
      );
    case 'key':
      return (
        <>
          <circle cx="8" cy="15" r="4" />
          <path d="M11 12l9-9" />
          <path d="M16.5 6.5L19 9" />
          <path d="M14 9l2 2" />
        </>
      );
    case 'printer':
      return (
        <>
          <path d="M7 9V4h10v5" />
          <rect x="4" y="9" width="16" height="8" rx="1.5" />
          <path d="M7 14h10v6H7v-6Z" />
        </>
      );
    case 'fileText':
      return (
        <>
          <path d="M6 3h8l4 4v13a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z" />
          <path d="M14 3v4h4" />
          <path d="M8.5 12h7" />
          <path d="M8.5 16h5" />
        </>
      );
    case 'link':
      return (
        <>
          <path d="M10 13.5a4.5 4.5 0 0 0 6.4 0l2.6-2.6a4.5 4.5 0 0 0-6.4-6.4l-1.5 1.5" />
          <path d="M14 10.5a4.5 4.5 0 0 0-6.4 0L5 13.1a4.5 4.5 0 0 0 6.4 6.4l1.5-1.5" />
        </>
      );
    case 'target':
      return (
        <>
          <circle cx="12" cy="12" r="9" />
          <circle cx="12" cy="12" r="5" />
          <circle cx="12" cy="12" r="1.5" />
        </>
      );
    case 'gitBranch':
      return (
        <>
          <circle cx="6.5" cy="6" r="2.2" />
          <circle cx="17.5" cy="7.5" r="2.2" />
          <circle cx="6.5" cy="18" r="2.2" />
          <path d="M6.5 8.2v7.6" />
          <path d="M17.5 9.7c0 4.5-4 5.3-11 5.3" />
        </>
      );
    case 'zap':
      return <polygon points="13 2.5 4.5 13.5 11.5 13.5 10.5 21.5 19.5 10.5 12.5 10.5 13 2.5" />;
    case 'info':
      return (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 11v5" />
          <path d="M12 8h.01" />
        </>
      );
    case 'moreHorizontal':
      return (
        <>
          <circle cx="6" cy="12" r="1.2" />
          <circle cx="12" cy="12" r="1.2" />
          <circle cx="18" cy="12" r="1.2" />
        </>
      );
    case 'folder':
      return (
        <path d="M3 7a2 2 0 0 1 2-2h4.2l2 2.2H19a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z" />
      );
    case 'lock':
      return (
        <>
          <rect x="4.5" y="10.5" width="15" height="10" rx="2" />
          <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
        </>
      );
    case 'unlock':
      return (
        <>
          <rect x="4.5" y="10.5" width="15" height="10" rx="2" />
          <path d="M8 10.5V7.5a4 4 0 0 1 7.6-1.7" />
        </>
      );
    case 'mail':
      return (
        <>
          <rect x="3" y="5" width="18" height="14" rx="2" />
          <path d="M4 6.5l8 6 8-6" />
        </>
      );
    case 'paperclip':
      return (
        <path d="M19.5 11.2l-8.1 8.1a4.5 4.5 0 0 1-6.4-6.4l8.6-8.6a3 3 0 0 1 4.2 4.2l-8.5 8.5a1.5 1.5 0 0 1-2.1-2.1l7.8-7.8" />
      );
    case 'smartphone':
      return (
        <>
          <rect x="6.5" y="2.5" width="11" height="19" rx="2" />
          <path d="M12 18h.01" />
        </>
      );
    case 'laptop':
      return (
        <>
          <rect x="4" y="5" width="16" height="11" rx="1.5" />
          <path d="M2 19h20" />
        </>
      );
    case 'rotateCcw':
      return (
        <>
          <path d="M4 10a8 8 0 1 0 2.3-5.6L4 6.8" />
          <path d="M4 3.5V7h3.5" />
        </>
      );
    case 'image':
      return (
        <>
          <rect x="3.5" y="4.5" width="17" height="15" rx="2" />
          <circle cx="8.5" cy="9.5" r="1.5" />
          <path d="M20.5 15.5l-4.5-4.5-7 7" />
        </>
      );
    case 'command':
      return (
        <path d="M18 6a2.5 2.5 0 1 0-2.5 2.5H8.5A2.5 2.5 0 1 0 11 6v12a2.5 2.5 0 1 0-2.5-2.5h7A2.5 2.5 0 1 0 13 18V6a2.5 2.5 0 1 0 5 0Z" />
      );
    case 'menu':
      return (
        <>
          <path d="M4 7h16" />
          <path d="M4 12h16" />
          <path d="M4 17h16" />
        </>
      );
    case 'mic':
      return (
        <>
          <rect x="9" y="3" width="6" height="11" rx="3" />
          <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0" />
          <path d="M12 18v3" />
          <path d="M8.5 21h7" />
        </>
      );
    case 'square':
      return <rect x="5" y="5" width="14" height="14" rx="2" />;
    case 'helpCircle':
      return (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M9.5 9.4a2.6 2.6 0 0 1 5 .9c0 1.7-2.5 2.1-2.5 3.6" />
          <path d="M12 17.2h.01" />
        </>
      );
    case 'bookmark':
      return <path d="M6.5 4h11a1 1 0 0 1 1 1v16l-6.5-4.2L5.5 21V5a1 1 0 0 1 1-1Z" />;
    case 'eye':
      return (
        <>
          <path d="M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12s-3.5 6.5-9.5 6.5S2.5 12 2.5 12Z" />
          <circle cx="12" cy="12" r="2.75" />
        </>
      );
    case 'eyeOff':
      return (
        <>
          <path d="M3 3l18 18" />
          <path d="M10.6 6.2A9.7 9.7 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a16.8 16.8 0 0 1-3.3 4.1" />
          <path d="M6.2 7.5A16.7 16.7 0 0 0 2.5 12s3.5 6.5 9.5 6.5c1.5 0 2.9-.3 4.1-.9" />
        </>
      );
    case 'award':
      return (
        <>
          <circle cx="12" cy="9" r="5.5" />
          <path d="M8.8 13.7L7.5 21l4.5-2.4L16.5 21l-1.3-7.3" />
        </>
      );
    case 'messageSquare':
      return (
        <path d="M4.5 5.5h15a1.5 1.5 0 0 1 1.5 1.5v9.5a1.5 1.5 0 0 1-1.5 1.5H9l-4.5 3.5V7a1.5 1.5 0 0 1 1.5-1.5Z" />
      );
    case 'arrowRight':
      return (
        <>
          <path d="M5 12h14" />
          <path d="M13 6l6 6-6 6" />
        </>
      );
    case 'arrowLeft':
      return (
        <>
          <path d="M19 12H5" />
          <path d="M11 6l-6 6 6 6" />
        </>
      );
    case 'table':
      return (
        <>
          <rect x="3.5" y="4.5" width="17" height="15" rx="2" />
          <path d="M3.5 9.5h17" />
          <path d="M3.5 14.5h17" />
          <path d="M9.5 9.5v10" />
        </>
      );
    case 'list':
      return (
        <>
          <path d="M9 6h11" />
          <path d="M9 12h11" />
          <path d="M9 18h11" />
          <path d="M4.5 6h.01" />
          <path d="M4.5 12h.01" />
          <path d="M4.5 18h.01" />
        </>
      );
  }
}

export function Icon({
  name,
  size = 16,
  strokeWidth = 1.5,
  className,
  'aria-label': ariaLabel,
}: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden={ariaLabel ? undefined : true}
      aria-label={ariaLabel}
      role={ariaLabel ? 'img' : undefined}
      focusable="false"
    >
      {renderPaths(name)}
    </svg>
  );
}

export function BrandMark({size = 20}: {size?: number}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <rect
        x="1.5"
        y="1.5"
        width="21"
        height="21"
        rx="5.5"
        fill="var(--os-bg-elevated)"
        stroke="var(--os-accent-border)"
        strokeWidth="1.5"
      />
      <path
        d="M12 5.2L17.2 10.6L12 18.8L6.8 10.6Z"
        stroke="var(--os-accent)"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="11" r="1.8" fill="var(--os-ink-primary)" />
    </svg>
  );
}
