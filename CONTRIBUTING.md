# Contributing

```bash
git clone https://github.com/jsebastian696/gesture-control-web
cd gesture-control-web
npm install
npm test
npm run typecheck
npm run demo   # http://localhost:5175/ (needs a webcam)
```

- Gesture logic lives in `src/gestures.ts` and `src/engine.ts` and is pure: add a test with a synthetic hand (`test/hands.ts`) for every change.
- When bumping `@mediapipe/tasks-vision`, keep it an exact version and update `MEDIAPIPE_VERSION` in `src/cursor.ts` (a test checks they match).
