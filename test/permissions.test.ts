// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GestureControlError, normalizeCameraError, startGestureControl } from '../src';

const err = (name: string, message = '') => Object.assign(new Error(message), { name: name });

function mockBrowser(permission: string | null, rejectWith: Error) {
  Object.defineProperty(window, 'isSecureContext', { value: true, configurable: true });
  Object.defineProperty(navigator, 'mediaDevices', {
    value: { getUserMedia: vi.fn().mockRejectedValue(rejectWith) },
    configurable: true,
  });
  Object.defineProperty(navigator, 'permissions', {
    value: permission === null ? undefined : { query: vi.fn().mockResolvedValue({ state: permission }) },
    configurable: true,
  });
}

afterEach(() => vi.restoreAllMocks());

describe('normalizeCameraError', () => {
  it('tells apart a user block from an OS block', () => {
    Object.defineProperty(window, 'isSecureContext', { value: true, configurable: true });
    expect(normalizeCameraError(err('NotAllowedError', 'Permission denied'))).toBe('not-allowed');
    expect(normalizeCameraError(err('NotAllowedError', 'Permission denied by system'))).toBe('blocked-by-system');
    expect(normalizeCameraError(err('NotFoundError'))).toBe('not-found');
    expect(normalizeCameraError(err('NotReadableError'))).toBe('in-use');
  });
});

describe('startGestureControl permission errors', () => {
  async function codeOf(): Promise<string> {
    try {
      await startGestureControl();
      return 'started';
    } catch (e) {
      return (e as GestureControlError).code;
    }
  }

  it('reports "blocked" when the site was already blocked (no prompt shown)', async () => {
    mockBrowser('denied', err('NotAllowedError', 'Permission denied'));
    expect(await codeOf()).toBe('blocked');
  });

  it('reports "not-allowed" when the user just clicked Block', async () => {
    mockBrowser('prompt', err('NotAllowedError', 'Permission denied'));
    expect(await codeOf()).toBe('not-allowed');
  });

  it('reports "blocked-by-system" when the OS denies the camera', async () => {
    mockBrowser('granted', err('NotAllowedError', 'Permission denied by system'));
    expect(await codeOf()).toBe('blocked-by-system');
  });

  it('works without the Permissions API', async () => {
    mockBrowser(null, err('NotAllowedError', 'Permission denied'));
    expect(await codeOf()).toBe('not-allowed');
  });
});
