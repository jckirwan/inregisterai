/** Files through the connector recipes (0158). */
import { expect, test } from 'bun:test';
import type { ApolloClient } from '@apollo/client';
import { gql } from '@apollo/client';
import { apolloConnector } from '../../../../recipes/api-apollo/connector.ts';
import { graphqlConnector } from '../../../../recipes/api-graphql/connector.ts';
import { functionsConnector } from '../../../../recipes/api-query-functions/connector.ts';

const cv = new File(['cv'], 'cv.pdf', { type: 'application/pdf' });
const one = new File(['1'], 'one.png', { type: 'image/png' });
const DOCUMENT = 'mutation Apply($job: ID!, $cv: Upload!, $more: [Upload!]) { apply(job: $job, cv: $cv, more: $more) { id } }';
const request = { name: 'jobs.apply', method: 'POST', url: 'https://api.example/graphql', headers: { 'X-Key': 'k' }, input: { job: '7' }, files: { cv, more: [one] } };

test('api-graphql sends the operation, a map and the files', async () => {
  const sent: RequestInit[] = [];
  const connector = graphqlConnector({
    endpoint: 'https://api.example/graphql',
    calls: { 'jobs.apply': { document: DOCUMENT, pick: data => data['apply'] } },
    fetch: async (_url, init) => (sent.push(init), Response.json({ data: { apply: { id: '1' } } })),
  });
  expect(await connector(request)).toEqual({ id: '1' });
  const form = sent[0]?.body as FormData;
  expect(JSON.parse(String(form.get('operations')))).toEqual({ query: DOCUMENT, variables: { job: '7', cv: null, more: [null] } });
  expect(JSON.parse(String(form.get('map')))).toEqual({ 0: ['variables.cv'], 1: ['variables.more.0'] });
  expect([(form.get('0') as File).name, (form.get('1') as File).name]).toEqual(['cv.pdf', 'one.png']);
  // The type has the form's boundary in it, so only `fetch` can write it.
  const headers = new Headers(sent[0]?.headers);
  expect([headers.get('content-type'), headers.get('x-key')]).toEqual([null, 'k']);
});

test('api-graphql sends JSON for a call with no file chosen, and never puts a file in an address', async () => {
  const sent: RequestInit[] = [];
  const options = { endpoint: 'https://api.example/graphql', calls: { 'jobs.apply': { document: DOCUMENT, pick: (data: Record<string, unknown>) => data['apply'] } }, fetch: async (_url: string, init: RequestInit) => (sent.push(init), Response.json({ data: { apply: {} } })) };
  await graphqlConnector(options)({ ...request, files: {} });
  expect(typeof sent[0]?.body).toBe('string');
  const read = { ...options, useGet: true, calls: { 'jobs.apply': { document: 'query Q { apply { id } }', pick: (data: Record<string, unknown>) => data['apply'] } } };
  await expect(graphqlConnector(read)(request)).rejects.toThrow('sends files');
  expect(sent).toHaveLength(1);
});

test('api-apollo refuses files until the site says its client can send them', async () => {
  const seen: unknown[] = [];
  const client = { defaultOptions: {}, mutate: async (options: { variables: unknown }) => (seen.push(options.variables), { data: { apply: { id: '1' } } }) } as unknown as ApolloClient;
  const calls = { 'jobs.apply': { document: gql(DOCUMENT), pick: (data: Record<string, unknown>) => data['apply'] } };
  await expect(apolloConnector({ client, calls })(request)).rejects.toThrow('sendsFiles: true');
  expect(seen).toEqual([]);
  expect(await apolloConnector({ client, calls, sendsFiles: true })(request)).toEqual({ id: '1' });
  expect(seen).toEqual([{ job: '7', cv, more: [one] }]);
});

test("a site's own function is given the files with the rest of the input", async () => {
  const seen: unknown[] = [];
  await functionsConnector({ 'jobs.apply': async input => (seen.push(input), {}) })(request);
  expect(seen).toEqual([{ job: '7', cv, more: [one] }]);
});
