import { describe, expect, test } from 'bun:test';
import { parseServeArgs, runServe } from '../src/serve.ts';

describe('--run-post-generate', () => {
  test('is off unless it is given', () => {
    expect(parseServeArgs(['definition']).runPostGenerate).toBeUndefined();
    expect(parseServeArgs(['definition', '--run-post-generate']).runPostGenerate).toBe(true);
  });

  test('is refused with --public', async () => {
    await expect(runServe(['definition', '--public', '--run-post-generate'], '0.0.0')).rejects.toThrow('only for a registry on your own machine');
  });

  test('is refused when host names are set', async () => {
    const before = process.env['INREGISTER_HOSTS'];
    process.env['INREGISTER_HOSTS'] = 'registry.example';
    try {
      await expect(runServe(['definition', '--run-post-generate'], '0.0.0')).rejects.toThrow('only for a registry on your own machine');
    } finally {
      if (before === undefined) delete process.env['INREGISTER_HOSTS'];
      else process.env['INREGISTER_HOSTS'] = before;
    }
  });
});
