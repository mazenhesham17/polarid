import { defineConfig } from '@playwright/test';

const PORT = 4173;

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  workers: '100%',
  use: { baseURL: `http://localhost:${PORT}` },
  projects: [
    { name: '1x', use: { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 } },
    { name: '2x', use: { viewport: { width: 360, height: 640 }, deviceScaleFactor: 2 } },
    { name: '3x', use: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 } },
  ],
  webServer: {
    command: `npm run build && npm run preview -- --port ${PORT} --strictPort`,
    port: PORT,
  },
});
