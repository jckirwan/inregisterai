import { describe, expect, test } from 'bun:test';
import { screenWidth } from '../src/behaviours/screens.ts';
import { useDefinition, onScreens } from '../src/defaults.ts';
import { readColumns } from '../src/responsive.ts';
import type { WebDefinition } from '../src/definition.ts';

/** The runtime reads the site's screen widths, and follows a live change to them (0220). */

const at = (screens?: Record<string, string>): WebDefinition => ({ manifest: screens === undefined ? {} : { screens } }) as unknown as WebDefinition;

describe('screen widths in the runtime', () => {
  test('behaviours and columns read what the definition says, and are told when it changes', () => {
    useDefinition(at());
    expect(screenWidth('md')).toBe('48rem');
    let told = 0;
    const stop = onScreens(() => (told += 1));
    useDefinition(at({ md: '56.25rem' }));
    expect(screenWidth('md')).toBe('56.25rem');
    expect(readColumns('1 md:2')?.steps[0]?.rem).toBe(56.25);
    useDefinition(at({ md: '56.25rem' }));
    expect(told).toBe(1);
    stop();
    useDefinition(at());
    expect(told).toBe(1);
  });
});
