import { describe, expect, test } from 'bun:test';
import { generatorOptionsFor } from '../src/live.ts';
import { hostsFromEnv } from '../src/serve.ts';

describe('the origin the registry gives the generator for font addresses', () => {
  test('INREGISTER_HOSTS set: the first host, over https', () => {
    expect(generatorOptionsFor(hostsFromEnv({ INREGISTER_HOSTS: 'Registry.Example, other.example' }))).toEqual({ fontBase: 'https://registry.example' });
  });

  test('only the Render host set: that host, over https', () => {
    expect(generatorOptionsFor(hostsFromEnv({ RENDER_EXTERNAL_HOSTNAME: 'inregister.onrender.com' }))).toEqual({ fontBase: 'https://inregister.onrender.com' });
  });

  test('both set: the first of INREGISTER_HOSTS wins', () => {
    expect(generatorOptionsFor(hostsFromEnv({ INREGISTER_HOSTS: 'registry.example', RENDER_EXTERNAL_HOSTNAME: 'inregister.onrender.com' }))).toEqual({ fontBase: 'https://registry.example' });
  });

  test('neither set, or only blanks: nothing, so addresses stay relative', () => {
    expect(generatorOptionsFor(hostsFromEnv({}))).toEqual({});
    expect(generatorOptionsFor(hostsFromEnv({ INREGISTER_HOSTS: ' , ', RENDER_EXTERNAL_HOSTNAME: '' }))).toEqual({});
    expect(generatorOptionsFor([])).toEqual({});
  });
});
