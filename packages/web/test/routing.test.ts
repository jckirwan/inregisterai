import { describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { type CompositionNode, loadDefinition } from '@inregister/definition';
import { htmlFileFor, isPageRequest, mockAnswer, mockRoutes, pageRoutes } from '../mock/routes.ts';
import type { WebDefinition } from '../src/definition.ts';
import { findPage, isRightToLeft } from '../src/lookup.ts';
import { inSiteRoute, routeOf } from '../src/routing.ts';

const SAMPLE = loadDefinition(join(import.meta.dir, '..', '..', '..', 'definition'));
const HERE = 'http://localhost:4301/demo/team?brand=b';

describe('routes', () => {
  test('the root is the landing page, how it works is at /how-it-works, and the demos are under /demo', () => {
    expect(findPage(SAMPLE, { route: '/' })?.name).toBe('landing-page');
    expect(findPage(SAMPLE, { route: '/demo/signup' })?.name).toBe('home-page');
    expect(findPage(SAMPLE, { route: '/demo/pricing' })?.name).toBe('pricing-page');
    expect(findPage(SAMPLE, { route: '/demo/team' })?.name).toBe('team-page');
    expect(findPage(SAMPLE, { route: '/pricing' })).toBeUndefined();
  });

  test('routeOf drops a slash at the end, and keeps the root', () => {
    expect(routeOf('/')).toBe('/');
    expect(routeOf('')).toBe('/');
    expect(routeOf('/demo/team')).toBe('/demo/team');
    expect(routeOf('/demo/team/')).toBe('/demo/team');
    expect(routeOf('/demo/team/index.html')).toBe('/demo/team');
    expect(routeOf('/index.html')).toBe('/');
  });

  test('a link to a page of this site gives its route', () => {
    expect(inSiteRoute(SAMPLE, '/demo/pricing', HERE)).toBe('/demo/pricing');
    expect(inSiteRoute(SAMPLE, '/demo/pricing/?brand=b', HERE)).toBe('/demo/pricing');
    expect(inSiteRoute(SAMPLE, '/', HERE)).toBe('/');
    expect(inSiteRoute(SAMPLE, 'http://localhost:4301/demo/signup', HERE)).toBe('/demo/signup');
  });

  test('a link to anywhere else is left to the browser', () => {
    expect(inSiteRoute(SAMPLE, '/v2/pricing/plans', HERE)).toBeUndefined();
    expect(inSiteRoute(SAMPLE, '/nowhere', HERE)).toBeUndefined();
    expect(inSiteRoute(SAMPLE, 'https://example.com/demo/pricing', HERE)).toBeUndefined();
    expect(inSiteRoute(SAMPLE, 'mailto:someone@example.com', HERE)).toBeUndefined();
    expect(inSiteRoute(SAMPLE, '/demo/pricing', 'not an address')).toBeUndefined();
  });

  // A link to a place on a page must scroll there. The browser does that, so the app must not take the click.
  test('a link to a place on a page is left to the browser', () => {
    expect(inSiteRoute(SAMPLE, '#live', 'http://localhost:4301/')).toBeUndefined();
    expect(inSiteRoute(SAMPLE, '/#start', 'http://localhost:4301/')).toBeUndefined();
    expect(inSiteRoute(SAMPLE, '/how-it-works#registry', HERE)).toBeUndefined();
  });

  test('every link in the site navigation leads to a page', () => {
    // The bar is in page-shell, so every page of the site has it.
    const find = (nodes: readonly CompositionNode[]): CompositionNode | undefined => {
      for (const node of nodes) {
        if (node.use === 'navbar') return node;
        const inner = find(Object.values(node.slots ?? {}).flat());
        if (inner !== undefined) return inner;
      }
      return undefined;
    };
    const nav = find(SAMPLE.entries['page-shell']?.composition ?? [])?.slots?.['links'] ?? [];
    // Links to pages of this site carry `to`. The health report is a file the build writes, so it is an outside link, with `href`.
    const targets = nav.filter(node => node.props?.['to'] !== undefined).map(node => node.props?.['to']);
    expect(targets).toEqual(['/', '/how-it-works', '/atoms', '/starting-from-a-scan', '/demo/signup']);
    // A line splits the site's own pages from the demo: the demo app, then the example health report last.
    expect(nav.findIndex(node => node.use === 'divider')).toBe(4);
    expect(nav.at(-1)?.props?.['href']).toBe('/health-report.html');
    for (const to of targets) expect(inSiteRoute(SAMPLE, String(to), HERE)).toBe(String(to));
    const outside = nav.filter(node => node.props?.['href'] !== undefined).map(node => node.props?.['href']);
    expect(outside).toEqual(['/health-report.html']);
  });
});

describe('right to left', () => {
  // The sample has no right-to-left language any more, so this test brings its own small definition.
  const small: Pick<WebDefinition, 'manifest'> = {
    manifest: { name: 'Small', brands: ['a'], defaultBrand: 'a', brandNames: { a: 'A' }, languages: ['en', 'he'], defaultLanguage: 'en', rightToLeft: ['he'] },
  };

  test('a language listed under rightToLeft reads right to left, and the others do not', () => {
    expect(isRightToLeft(small, 'he')).toBe(true);
    expect(isRightToLeft(small, 'en')).toBe(false);
  });

  test('the sample has no right-to-left language', () => {
    for (const language of SAMPLE.manifest.languages) expect(isRightToLeft(SAMPLE, language)).toBe(false);
  });
});

describe('what the servers know', () => {
  test('the page routes come from the definition', () => {
    expect(pageRoutes().sort()).toEqual(['/', '/atoms', '/atoms-more', '/atoms-screen', '/demo/pricing', '/demo/signup', '/demo/team', '/how-it-works', '/starting-from-a-scan']);
  });

  test('a server-style site keeps one HTML file for each route', () => {
    expect(htmlFileFor('/')).toBe('index.html');
    expect(htmlFileFor('/demo/pricing')).toBe('demo/pricing/index.html');
    expect(htmlFileFor('/demo/pricing/')).toBe('demo/pricing/index.html');
  });

  test('a browser asking for a page gets the app, on any route', () => {
    const browser = 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8';
    expect(isPageRequest('GET', browser, '/')).toBe(true);
    expect(isPageRequest('GET', browser, '/demo/pricing')).toBe(true);
    expect(isPageRequest('GET', browser, '/demo/team/')).toBe(true);
    expect(isPageRequest('GET', browser, '/anything/else')).toBe(true);
  });

  test('a request for a file or for data does not get the app', () => {
    expect(isPageRequest('GET', '*/*', '/main.js')).toBe(false);
    expect(isPageRequest('GET', 'text/html', '/main.css')).toBe(false);
    expect(isPageRequest('GET', '*/*', '/v2/nothing/here')).toBe(false);
    expect(isPageRequest('GET', 'application/json', '/v2/pricing/plans')).toBe(false);
    expect(isPageRequest('GET', null, '/demo/pricing')).toBe(false);
    expect(isPageRequest('POST', 'text/html', '/demo/pricing')).toBe(false);
  });

  test('the stand-in backend still answers its own paths, and only those', () => {
    const routes = mockRoutes();
    expect(JSON.parse(mockAnswer(routes, 'GET', '/v2/pricing/plans') ?? 'null').items).toBeArray();
    expect(JSON.parse(mockAnswer(routes, 'get', '/v2/team/members') ?? 'null')).toBeArray();
    for (const route of pageRoutes()) expect(mockAnswer(routes, 'GET', route)).toBeUndefined();
  });
});
