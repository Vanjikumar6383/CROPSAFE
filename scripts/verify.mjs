#!/usr/bin/env node
/**
 * WildGuard Monorepo Verification Runner
 *
 * Runs:
 *  1. Monorepo structure & stale-directory checks (`frontend/`, `backend/`, `database/`)
 *  2. Workspace TypeScript checks (`npm run typecheck`)
 *  3. Workspace builds (`npm run build` -> backend tsc + frontend next build) & 17-page manifest check
 *  4. All automated tests in `tests/` (`.test.mjs` via `node --test`, `.test.ts` via `npx tsx --tsconfig tests/tsconfig.json --test`)
 */

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const isWin = process.platform === 'win32';

const args = new Set(process.argv.slice(2));
const skipBuild = args.has('--skip-build');
const testsOnly = args.has('--tests-only');

const REQUIRED_17_ROUTES = [
  '/',
  '/register',
  '/login',
  '/forgot-password',
  '/dashboard',
  '/report',
  '/alerts',
  '/map',
  '/community',
  '/notifications',
  '/safety',
  '/profile',
  '/farms',
  '/admin',
  '/admin/reports',
  '/admin/farmers',
  '/admin/settings',
];

function runStep(label, command, cmdArgs, options = {}) {
  console.log(`\n=== [WildGuard Verify] ${label} ===`);
  const res = spawnSync(command, cmdArgs, {
    cwd: ROOT,
    stdio: options.capture ? ['ignore', 'pipe', 'pipe'] : 'inherit',
    encoding: options.capture ? 'utf8' : undefined,
    shell: isWin,
    env: { ...process.env, ...options.env },
  });
  if (options.capture) {
    if (res.stdout) process.stdout.write(res.stdout);
    if (res.stderr) process.stderr.write(res.stderr);
  }
  const ok = res.status === 0;
  console.log(`--- ${label}: ${ok ? 'PASS' : `FAIL (exit ${res.status})`} ---`);
  return { label, ok, status: res.status ?? 1, stdout: res.stdout ?? '', stderr: res.stderr ?? '' };
}

function listFiles(dir, predicate) {
  if (!fs.existsSync(dir)) return [];
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...listFiles(full, predicate));
    } else if (!predicate || predicate(full)) {
      results.push(full);
    }
  }
  return results;
}

const results = [];
const hasNodeModules = fs.existsSync(path.join(ROOT, 'node_modules'));

if (!testsOnly) {
  const structureOk =
    fs.existsSync(path.join(ROOT, 'frontend/package.json')) &&
    fs.existsSync(path.join(ROOT, 'backend/package.json')) &&
    fs.existsSync(path.join(ROOT, 'database/package.json')) &&
    !fs.existsSync(path.join(ROOT, 'src')) &&
    !fs.existsSync(path.join(ROOT, 'db'));
  results.push({
    label: 'Monorepo Structure (frontend/, backend/, database/, clean root)',
    ok: structureOk,
    status: structureOk ? 0 : 1,
  });

  if (!hasNodeModules) {
    console.error('node_modules not found. Install dependencies (`npm install`) before running typecheck/build.');
    results.push({ label: 'Dependencies (node_modules)', ok: false, status: 1 });
  } else {
    results.push(runStep('Workspace TypeScript Check (npm run typecheck)', 'npm', ['run', 'typecheck']));

    if (!skipBuild) {
      const buildRes = runStep('Workspace Build (npm run build)', 'npm', ['run', 'build'], {
        capture: true,
      });
      results.push(buildRes);
      if (buildRes.ok) {
        const missingInManifest = REQUIRED_17_ROUTES.filter((route) => {
          const escaped = route.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          return !new RegExp(`[○ƒ]\\s+${escaped}(?:\\s|$)`).test(buildRes.stdout);
        });
        const manifestOk = missingInManifest.length === 0;
        if (!manifestOk) {
          console.error(`Missing routes in frontend build manifest: ${missingInManifest.join(', ')}`);
        } else {
          console.log('Verified all 17 Section 16 application routes in Next.js build manifest.');
        }
        results.push({
          label: 'Frontend Build Route Manifest (17 Section 16 pages)',
          ok: manifestOk,
          status: manifestOk ? 0 : 1,
        });
      }
    }
  }
}

const testFilesMjs = listFiles(path.join(ROOT, 'tests'), (f) => f.endsWith('.test.mjs')).sort();
const testFilesTs = listFiles(path.join(ROOT, 'tests'), (f) => f.endsWith('.test.ts')).sort();

if (testFilesMjs.length === 0 && testFilesTs.length === 0) {
  console.error('No *.test.mjs or *.test.ts files found under tests/');
  results.push({ label: 'Automated Tests', ok: false, status: 1 });
} else {
  if (testFilesMjs.length > 0) {
    const relMjs = testFilesMjs.map((f) => path.relative(ROOT, f));
    results.push(runStep(`Automated Test Suite (.mjs, ${relMjs.length} files)`, 'node', ['--test', ...relMjs]));
  }
  if (testFilesTs.length > 0) {
    if (!hasNodeModules) {
      results.push({ label: `Automated Test Suite (.ts, ${testFilesTs.length} files)`, ok: false, status: 1 });
    } else {
      const relTs = testFilesTs.map((f) => path.relative(ROOT, f));
      results.push(
        runStep(
          `Automated Test Suite (.ts, ${relTs.length} files)`,
          'npx',
          ['tsx', '--tsconfig', 'tests/tsconfig.json', '--test', ...relTs]
        )
      );
    }
  }
}

console.log('\n=== [WildGuard Verify] Summary ===');
for (const r of results) {
  console.log(`  ${r.ok ? '[PASS]' : '[FAIL]'} ${r.label}`);
}

const allPassed = results.every((r) => r.ok);
process.exit(allPassed ? 0 : 1);
