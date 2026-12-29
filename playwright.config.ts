import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  workers: 4,
  timeout: 30_000,
  reporter: 'line',
  use: {
    channel: 'chrome',
    viewport: { width: 1440, height: 900 },
    launchOptions: { args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] },
  },
  projects: [
    { name: 'app', testDir: 'tests/browser', use: { baseURL: 'http://localhost:5199' } },
    { name: 'built', testDir: 'tests/built', use: { baseURL: 'http://localhost:5198' } },
  ],
  webServer: [
    { command: 'npx vite --port 5199 --strictPort', url: 'http://localhost:5199/tests/browser/blank.html', reuseExistingServer: true },
    { command: 'npx vite build && npx vite preview --port 5198 --strictPort', url: 'http://localhost:5198', reuseExistingServer: false },
  ],
});
