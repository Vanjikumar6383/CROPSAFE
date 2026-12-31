import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function walkFiles(dir, extFilter) {
  if (!fs.existsSync(dir)) return [];
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...walkFiles(full, extFilter));
    } else if (!extFilter || extFilter(full)) {
      files.push(full);
    }
  }
  return files;
}

test('All 17 WildGuard application pages exist under frontend/src/app', () => {
  const expectedPages = [
    'frontend/src/app/page.tsx',
    'frontend/src/app/register/page.tsx',
    'frontend/src/app/login/page.tsx',
    'frontend/src/app/forgot-password/page.tsx',
    'frontend/src/app/dashboard/page.tsx',
    'frontend/src/app/report/page.tsx',
    'frontend/src/app/alerts/page.tsx',
    'frontend/src/app/map/page.tsx',
    'frontend/src/app/community/page.tsx',
    'frontend/src/app/notifications/page.tsx',
    'frontend/src/app/safety/page.tsx',
    'frontend/src/app/profile/page.tsx',
    'frontend/src/app/farms/page.tsx',
    'frontend/src/app/admin/page.tsx',
    'frontend/src/app/admin/reports/page.tsx',
    'frontend/src/app/admin/farmers/page.tsx',
    'frontend/src/app/admin/settings/page.tsx',
  ];

  for (const rel of expectedPages) {
    assert.ok(fs.existsSync(path.join(ROOT, rel)), `Missing page: ${rel}`);
  }
});

test('frontend/next.config.ts proxies /api/* and /uploads/* to backend server', () => {
  const nextConfig = fs.readFileSync(path.join(ROOT, 'frontend/next.config.ts'), 'utf8');
  assert.match(nextConfig, /\/api\/:path\*/);
  assert.match(nextConfig, /\/uploads\/:path\*/);
  assert.match(nextConfig, /127\.0\.0\.1:4000/);
});

test('Every endpoint referenced in frontend/src/lib/client-api.ts is handled by backend Express routes', () => {
  const clientApi = fs.readFileSync(path.join(ROOT, 'frontend/src/lib/client-api.ts'), 'utf8');
  const routeMatches = [...clientApi.matchAll(/['"`](\/api\/[^'"`?$]+)['"`]/g)].map((m) => m[1]);
  assert.ok(routeMatches.length >= 20, 'Expected >= 20 API routes in client-api.ts');

  const backendServerPath = path.join(ROOT, 'backend/src/server.ts');
  assert.ok(fs.existsSync(backendServerPath), 'Missing backend/src/server.ts');

  const backendFiles = [
    backendServerPath,
    ...walkFiles(path.join(ROOT, 'backend/src/routes'), (f) => f.endsWith('.ts')),
  ];
  const backendSource = backendFiles.map((f) => fs.readFileSync(f, 'utf8')).join('\n');

  // Verify route prefixes exist in server.ts and subpaths exist across routes/**
  const expectedPrefixes = [
    '/api/auth',
    '/api/profile',
    '/api/farms',
    '/api/reports',
    '/api/alerts',
    '/api/dashboard',
    '/api/notifications',
    '/api/safety',
    '/api/uploads',
    '/api/admin',
  ];
  const serverSource = fs.readFileSync(backendServerPath, 'utf8');
  for (const prefix of expectedPrefixes) {
    assert.ok(
      serverSource.includes(prefix),
      `backend/src/server.ts must mount router for ${prefix}`
    );
  }

  for (const apiPath of new Set(routeMatches)) {
    const normalized = apiPath.replace(/\$\{[^}]+\}/g, ':id');
    const segments = normalized.replace(/^\/api\/[^/]+/, '');
    if (segments && segments !== '') {
      const subToken = segments.replace(/:id/g, '');
      const cleanToken = subToken.split('/').filter(Boolean).pop();
      if (cleanToken) {
        assert.ok(
          backendSource.includes(cleanToken),
          `Backend routes appear to be missing endpoint segment '${cleanToken}' for ${apiPath}`
        );
      }
    }
  }
});

test('Black-dominant monochrome design system: UI files avoid light-mode leftovers, rainbow colors, and decorative gradients', () => {
  const uiFiles = [
    ...walkFiles(path.join(ROOT, 'frontend/src/app'), (f) => f.endsWith('.tsx')),
    ...walkFiles(path.join(ROOT, 'frontend/src/components'), (f) => f.endsWith('.tsx')),
  ];

  assert.ok(uiFiles.length >= 25);
  const forbiddenPatterns = [
    /\bbg-gradient-to-/i,
    /\bfrom-(blue|purple|pink|indigo|emerald|teal|cyan|green|yellow|orange|violet)-/i,
    /\bbg-(blue|purple|pink|indigo|emerald|teal|cyan|green|violet)-(50|100|200|300|400|500|600|700|800|900)\b/,
    /bg-\[#F5F5F5\]/i,
    /text-\[#111111\]/i,
    /text-\[#737373\]/i,
  ];

  for (const file of uiFiles) {
    const content = fs.readFileSync(file, 'utf8');
    const rel = path.relative(ROOT, file);
    for (const pat of forbiddenPatterns) {
      assert.doesNotMatch(content, pat, `Disallowed class ${pat} found in ${rel}`);
    }
  }
});

test('Service worker frontend/public/sw.js handles push and notificationclick events', () => {
  const swPath = path.join(ROOT, 'frontend/public/sw.js');
  assert.ok(fs.existsSync(swPath), 'Missing frontend/public/sw.js');
  const sw = fs.readFileSync(swPath, 'utf8');
  assert.match(sw, /addEventListener\(\s*['"]push['"]/);
  assert.match(sw, /addEventListener\(\s*['"]notificationclick['"]/);
  assert.match(sw, /showNotification/);
});

test('CARTO map tile helper uses ?key= query param and safe OSM fallback', () => {
  const provider = fs.readFileSync(
    path.join(ROOT, 'frontend/src/components/maps/GoogleMapProvider.tsx'),
    'utf8'
  );
  assert.match(provider, /basemaps\.cartocdn\.com\/rastertiles\/dark_all\/\{z\}\/\{x\}\/\{y\}\{r\}\.png\?key=/);
  assert.doesNotMatch(provider, /\?api_key=/);
  assert.match(provider, /tile\.openstreetmap\.org\/\{z\}\/\{x\}\/\{y\}\.png/);
});

test('Mobile responsiveness audit: viewport, overflow-x guards, Leaflet z-index isolation, Table scroll, and mobile nav drawer', () => {
  const layout = fs.readFileSync(path.join(ROOT, 'frontend/src/app/layout.tsx'), 'utf8');
  assert.match(layout, /export const viewport:\s*Viewport/);
  assert.match(layout, /width:\s*['"]device-width['"]/);
  assert.match(layout, /initialScale:\s*1/);

  const css = fs.readFileSync(path.join(ROOT, 'frontend/src/app/globals.css'), 'utf8');
  assert.match(css, /overflow-x:\s*(clip|hidden)/i);
  assert.match(css, /\.leaflet-container[\s\S]*z-index:\s*0/);

  const table = fs.readFileSync(path.join(ROOT, 'frontend/src/components/ui/Table.tsx'), 'utf8');
  assert.match(table, /overflow-x-auto/);

  const navbar = fs.readFileSync(path.join(ROOT, 'frontend/src/components/layout/Navbar.tsx'), 'utf8');
  assert.match(navbar, /Open navigation menu/);
  assert.match(navbar, /lg:hidden/);
  assert.match(navbar, /min-h-\[44px\]/);

  const sidebar = fs.readFileSync(path.join(ROOT, 'frontend/src/components/layout/Sidebar.tsx'), 'utf8');
  assert.match(sidebar, /Close navigation menu/);
  assert.match(sidebar, /w-\[min\(16rem,85vw\)\]/);

  const appShell = fs.readFileSync(path.join(ROOT, 'frontend/src/components/layout/AppShell.tsx'), 'utf8');
  assert.match(appShell, /overflow-x-hidden/);

  // Ensure no oversized fixed horizontal widths (>= 320px) are hardcoded without responsive prefixes
  const uiFiles = [
    ...walkFiles(path.join(ROOT, 'frontend/src/app'), (f) => f.endsWith('.tsx')),
    ...walkFiles(path.join(ROOT, 'frontend/src/components'), (f) => f.endsWith('.tsx')),
  ];
  for (const file of uiFiles) {
    const content = fs.readFileSync(file, 'utf8');
    const rel = path.relative(ROOT, file);
    assert.doesNotMatch(
      content,
      /(?<![a-z:-])\bw-\[(3[2-9]\d|[4-9]\d\d|\d{4,})px\]/,
      `Oversized fixed width found in ${rel}`
    );
  }
});
