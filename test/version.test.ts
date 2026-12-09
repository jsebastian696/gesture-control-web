import { describe, expect, it } from 'vitest';
import pkg from '../package.json';
import { DEFAULT_WASM, MEDIAPIPE_VERSION } from '../src';

describe('MediaPipe version', () => {
  it('the WASM runtime URL matches the exact npm dependency', () => {
    expect(pkg.dependencies['@mediapipe/tasks-vision']).toBe(MEDIAPIPE_VERSION);
    expect(DEFAULT_WASM).toContain(`@${MEDIAPIPE_VERSION}/`);
  });
});
