import { describe, expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { loadDefinition } from '@inregister/definition';
import { jsxTypes } from '../src/jsx.ts';

const ROOT = join(import.meta.dir, '..', '..', '..');

/** What every version's types share, cut down to what decides which `JSX` namespace is read. */
const SHARED = `
  type ComponentType<P = {}> = (props: P) => any;
  interface HTMLAttributes<T> { id?: string; children?: any }
  type DetailedHTMLProps<E, T> = E;
  type ComponentProps<T extends keyof JSX.IntrinsicElements | ComponentType<any>> = T extends ComponentType<infer P> ? P : T extends keyof JSX.IntrinsicElements ? JSX.IntrinsicElements[T] : {};
  type ElementType<P = any> = { [K in keyof JSX.IntrinsicElements]: P extends JSX.IntrinsicElements[K] ? K : never }[keyof JSX.IntrinsicElements] | ComponentType<P>;
`;
const INTRINSIC = 'div: React.HTMLAttributes<HTMLDivElement>; span: React.HTMLAttributes<HTMLSpanElement>;';
const MEMBERS = 'interface Element {} interface ElementClass {} interface ElementAttributesProperty { props: {} } interface ElementChildrenAttribute { children: {} } interface IntrinsicAttributes { key?: string } interface IntrinsicClassAttributes<T> { ref?: T }';

/**
 * Typed stand-ins for `@types/react`, by the one thing that differs: where `JSX` lives. 17 has only the global one; 18 has
 * `React.JSX`, which its global one extends; 19 has only `React.JSX`. The last is also checked against the real package.
 */
const STAND_INS = {
  '17': {
    'index.d.ts': `export = React; export as namespace React;
declare namespace React {${SHARED}  function useState(): any; }
declare global { namespace JSX { ${MEMBERS} interface IntrinsicElements { ${INTRINSIC} } } }`,
    'jsx-runtime.d.ts': `import './';`,
  },
  '18': {
    'index.d.ts': `export = React; export as namespace React;
declare namespace React {${SHARED}
  function useId(): string;
  namespace JSX { ${MEMBERS} interface IntrinsicElements { ${INTRINSIC} } }
}
declare global { namespace JSX {
  interface Element extends React.JSX.Element {} interface ElementClass extends React.JSX.ElementClass {}
  interface ElementAttributesProperty extends React.JSX.ElementAttributesProperty {} interface ElementChildrenAttribute extends React.JSX.ElementChildrenAttribute {}
  interface IntrinsicAttributes extends React.JSX.IntrinsicAttributes {} interface IntrinsicClassAttributes<T> extends React.JSX.IntrinsicClassAttributes<T> {}
  interface IntrinsicElements extends React.JSX.IntrinsicElements {}
} }`,
    'jsx-runtime.d.ts': `import * as React from './';
export namespace JSX { interface Element extends React.JSX.Element {} interface IntrinsicElements extends React.JSX.IntrinsicElements {} interface IntrinsicAttributes extends React.JSX.IntrinsicAttributes {} interface ElementChildrenAttribute extends React.JSX.ElementChildrenAttribute {} }`,
  },
} as const;

/** A site that names elements both ways another library's `component` setting does, and writes one of ours. */
const APP = `import type { ComponentProps, ElementType } from 'react';
declare function Box(props: { component?: ElementType }): any;
const Wrap = (props: ComponentProps<'div'>) => <div {...props} />;
export const app = (
  <Wrap id="a">
    <Box component="div" />
    <Box component="span" />
    <ir-button label="Save" onpress={event => event.detail} />
  </Wrap>
);
`;

const TYPES = jsxTypes(loadDefinition(join(ROOT, 'definition')));

/** What `tsc` says of the site above with these types, in each way a site can compile JSX. */
function compile(version: '17' | '18' | '19'): string {
  const dir = mkdtempSync(join(tmpdir(), `ir-jsx-${version}-`));
  try {
    const put = (path: string, content: string): void => {
      mkdirSync(dirname(join(dir, path)), { recursive: true });
      writeFileSync(join(dir, path), content);
    };
    if (version === '19') {
      mkdirSync(join(dir, 'node_modules', '@types'), { recursive: true });
      symlinkSync(join(ROOT, 'node_modules', '.bun', 'node_modules', '@types', 'react'), join(dir, 'node_modules', '@types', 'react'));
    } else for (const [path, content] of Object.entries(STAND_INS[version])) put(`node_modules/@types/react/${path}`, content);
    put('app.tsx', APP);
    put('jsx.d.ts', TYPES);
    let said = '';
    for (const jsx of ['react-jsx', 'preserve']) {
      put('tsconfig.json', JSON.stringify({ compilerOptions: { target: 'ES2022', lib: ['ES2022', 'DOM'], module: 'esnext', moduleResolution: 'bundler', strict: true, noEmit: true, types: [], jsx }, files: ['app.tsx', 'jsx.d.ts'] }));
      const done = Bun.spawnSync([join(ROOT, 'node_modules', '.bin', 'tsc'), '-p', dir], { stdout: 'pipe', stderr: 'pipe' });
      said += done.stdout.toString();
    }
    return said;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

describe('web/jsx.d.ts, with the types of each React a site may have (#375)', () => {
  for (const version of ['17', '18', '19'] as const) {
    test(`compiles on React ${version}, and hides no element of the site's own`, () => {
      expect(compile(version)).toBe('');
    }, 60_000);
  }
});
