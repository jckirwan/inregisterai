import { describe, expect, test } from 'bun:test';
import { followBuilds } from '../src/rebuild.ts';

/** A registry that only says when a change was accepted. */
function fakeRegistry() {
  const listeners = new Set<(event: unknown) => void>();
  return {
    subscribe(listener: (event: unknown) => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    accept() {
      for (const listener of listeners) listener({});
    },
  };
}

const pause = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

describe('a site build follows the registry', () => {
  test('changes that land close together start one build', async () => {
    const registry = fakeRegistry();
    const calls: string[] = [];
    const lines: string[] = [];
    const builds = followBuilds(registry, 'https://hooks.example/secret', {
      quietFor: 20,
      log: line => lines.push(line),
      post: async url => {
        calls.push(url);
        return { ok: true, status: 201 };
      },
    });
    registry.accept();
    registry.accept();
    registry.accept();
    await pause(60);
    expect(calls).toEqual(['https://hooks.example/secret']);
    expect(lines).toEqual(['Asked the site to build again, for 3 accepted change(s).']);
    await builds.stop();
    expect(calls).toHaveLength(1);
  });

  test('no change, no build', async () => {
    const registry = fakeRegistry();
    let calls = 0;
    const builds = followBuilds(registry, 'https://hooks.example/secret', { quietFor: 10, post: async () => ((calls += 1), { ok: true, status: 200 }) });
    await pause(30);
    await builds.stop();
    expect(calls).toBe(0);
  });

  test('stopping asks for a build that was still waiting', async () => {
    const registry = fakeRegistry();
    let calls = 0;
    const builds = followBuilds(registry, 'https://hooks.example/secret', { quietFor: 10_000, post: async () => ((calls += 1), { ok: true, status: 200 }) });
    registry.accept();
    await builds.stop();
    expect(calls).toBe(1);
  });

  test('a hook that fails is said, never with its address, and the next change tries again', async () => {
    const registry = fakeRegistry();
    const lines: string[] = [];
    let calls = 0;
    const builds = followBuilds(registry, 'https://hooks.example/secret', {
      quietFor: 10,
      log: line => lines.push(line),
      post: async () => {
        calls += 1;
        if (calls === 1) throw new Error('offline');
        return { ok: false, status: 500 };
      },
    });
    registry.accept();
    await pause(30);
    registry.accept();
    await pause(30);
    await builds.stop();
    expect(calls).toBe(2);
    expect(lines[0]).toContain('could not be reached (offline)');
    expect(lines[1]).toContain('answered 500');
    expect(lines.join('\n')).not.toContain('secret');
  });
});
