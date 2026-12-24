# Polaroid Story

Turns 1-30 photos into one 1080 x 1920 story image: a pile of tilted polaroids with
your text in the middle. Everything runs in the browser; photos never leave the device.
See [SPEC.md](SPEC.md) for the full specification. Phases 1 and 2 are built.

```bash
npm install
npm run dev        # start the app
npm run check      # types, lint, unit tests, production build, end-to-end tests
```

The end-to-end tests need a browser once: `npx playwright install chromium`.
