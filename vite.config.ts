import fs from 'node:fs';
import path from 'node:path';
import type {IncomingMessage, ServerResponse} from 'node:http';
import {defineConfig, type Plugin} from 'vite';
import react from '@vitejs/plugin-react';

const SARAMIN_BASENAME = 'saramin_local.json';

function serveJsonFile(
  filePath: string,
  res: ServerResponse,
  notFoundSilent = true,
) {
  if (!fs.existsSync(filePath)) {
    res.statusCode = 404;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(notFoundSilent ? '{}' : JSON.stringify({error: 'Not found'}));
    return;
  }
  const content = fs.readFileSync(filePath);
  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(content);
}

function serveSilentNotFound(res: ServerResponse) {
  res.statusCode = 404;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end('{}');
}

function findFilesByBasename(dir: string, targetLower: string, found: string[] = []): string[] {
  if (!fs.existsSync(dir)) return found;
  for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      findFilesByBasename(fullPath, targetLower, found);
    } else if (entry.name.toLowerCase() === targetLower) {
      found.push(fullPath);
    }
  }
  return found;
}

function careerOsFeedsPlugin(): Plugin {
  const rootDir = __dirname;
  const webDir = path.resolve(rootDir, 'web');
  const distDir = path.resolve(rootDir, 'dist');
  const activitiesPath = path.join(webDir, 'activities.json');
  const distActivitiesPath = path.join(distDir, 'activities.json');
  const saraminLocalPath = path.join(webDir, SARAMIN_BASENAME);

  const isActivitiesRequest = (cleanUrl: string) =>
    cleanUrl === '/activities.json' || cleanUrl.endsWith('/activities.json');
  const isSaraminLocalRequest = (cleanUrl: string) =>
    cleanUrl === `/${SARAMIN_BASENAME}` || cleanUrl.endsWith(`/${SARAMIN_BASENAME}`);

  return {
    name: 'career-os-feeds',
    configureServer(server) {
      server.middlewares.use((req: IncomingMessage, res: ServerResponse, next: () => void) => {
        const cleanUrl = (req.url || '').split('?')[0];
        if (isActivitiesRequest(cleanUrl)) {
          serveJsonFile(activitiesPath, res);
          return;
        }
        if (isSaraminLocalRequest(cleanUrl)) {
          serveJsonFile(saraminLocalPath, res);
          return;
        }
        next();
      });
    },
    configurePreviewServer(server) {
      server.middlewares.use((req: IncomingMessage, res: ServerResponse, next: () => void) => {
        const cleanUrl = (req.url || '').split('?')[0];
        if (isActivitiesRequest(cleanUrl)) {
          serveJsonFile(fs.existsSync(distActivitiesPath) ? distActivitiesPath : activitiesPath, res);
          return;
        }
        if (isSaraminLocalRequest(cleanUrl)) {
          // Mirror GitHub Pages production behavior: local-only feed is never exposed.
          serveSilentNotFound(res);
          return;
        }
        next();
      });
    },
    generateBundle(_options, bundle) {
      for (const fileName of Object.keys(bundle)) {
        if (/(?:^|[\\/])saramin_local\.json$/i.test(fileName)) {
          delete bundle[fileName];
        }
      }
    },
    closeBundle() {
      // Public build ONLY copies web/activities.json; never copy web/saramin_local.json.
      if (!fs.existsSync(distDir)) return;
      if (fs.existsSync(activitiesPath)) {
        fs.copyFileSync(activitiesPath, distActivitiesPath);
      }
      const leaked = findFilesByBasename(distDir, SARAMIN_BASENAME);
      for (const filePath of leaked) {
        fs.unlinkSync(filePath);
      }
      const remaining = findFilesByBasename(distDir, SARAMIN_BASENAME);
      if (remaining.length > 0) {
        throw new Error(`Build blocked: ${SARAMIN_BASENAME} leaked into dist/ (${remaining.join(', ')})`);
      }
    },
  };
}

function manualChunks(id: string): string | undefined {
  const norm = id.replace(/\\/g, '/');
  if (!norm.includes('/node_modules/')) return undefined;
  if (
    norm.includes('/node_modules/react/') ||
    norm.includes('/node_modules/react-dom/') ||
    norm.includes('/node_modules/scheduler/')
  ) {
    return 'vendor-react';
  }
  if (
    norm.includes('/node_modules/intl-messageformat/') ||
    norm.includes('/node_modules/@formatjs/')
  ) {
    return 'vendor-intl';
  }
  if (norm.includes('/node_modules/@stylexjs/')) {
    return 'vendor-stylex';
  }
  if (
    /\/node_modules\/@astryxdesign\/core\/dist\/(DateInput|Calendar|TimeInput|Selector|Slider|NumberInput|TextInput|TextArea|CheckboxInput|SegmentedControl|Field|FieldStatus|Dialog|Banner|Collapsible|TabList|DropdownMenu|ProgressBar|Card|ClickableCard|Badge|Divider|Section|Item)\//.test(
      norm,
    )
  ) {
    return 'vendor-astryx-components';
  }
  if (norm.includes('/node_modules/@astryxdesign/')) {
    return 'vendor-astryx-core';
  }
  return undefined;
}

export default defineConfig({
  // Relative './' works identically on GitHub Pages (/career-academic-os/), local vite dev, and vite preview,
  // matching relative './activities.json' and './saramin_local.json' fetches in CareerOsContext.
  base: './',
  plugins: [react(), careerOsFeedsPlugin()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        manualChunks,
      },
    },
  },
  server: {
    port: 5173,
    strictPort: false,
  },
});
