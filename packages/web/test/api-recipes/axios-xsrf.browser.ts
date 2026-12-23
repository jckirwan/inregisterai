/**
 * Run by `axios.test.ts` in its own process, with just enough of a browser for axios to add its XSRF header. It asks the
 * backend given as the argument, which keeps the headers that arrived.
 */
const origin = process.argv[2] ?? '';
Reflect.set(globalThis, 'window', { location: { href: `${origin}/` } });
Reflect.set(globalThis, 'document', { cookie: 'site-xsrf=example-secret' });

const { default: axios } = await import('axios');
const { axiosConnector } = await import('../../../../recipes/api-axios/connector.ts');

const api = axios.create({ baseURL: origin, adapter: 'fetch', xsrfCookieName: 'site-xsrf', xsrfHeaderName: 'x-site-xsrf' });
await axiosConnector(api)({ method: 'POST', url: '/books', headers: { 'content-type': 'application/json' }, body: '{"title":"Emma"}', input: { title: 'Emma' } });
console.log('sent');
process.exit(0);

export {};
