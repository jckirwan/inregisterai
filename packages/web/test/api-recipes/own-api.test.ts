import { describe, expect, test } from 'bun:test';
import axios from 'axios';
import { ofetch } from 'ofetch';
import { axiosConnector } from '../../../../recipes/api-axios/connector.ts';
import { vueConnector } from '../../../../recipes/api-vue/connector.ts';
import type { ConnectorRequest } from '../../src/contract/connector.ts';

/** A site's axios or ofetch instance may add a token to everything it sends, so it sends only to the API it was given for. */
describe('a connector that uses a whole instance keeps to its own API', () => {
  const makers = {
    axios: (api?: string) => axiosConnector(axios.create({ headers: { 'x-site': 'mine' } }), api === undefined ? {} : { api }),
    ofetch: (api?: string) => vueConnector({ fetcher: ofetch.create({ headers: { 'x-site': 'mine' } }), ...(api === undefined ? {} : { api }) }),
  };

  for (const [name, make] of Object.entries(makers)) {
    test(name, async () => {
      let heard = 0;
      const server = Bun.serve({ port: 0, fetch: request => Response.json({ site: request.headers.get('x-site'), heard: ++heard }) });
      try {
        const call = (api?: string): ConnectorRequest => ({ name: 'books.list', ...(api === undefined ? {} : { api }), method: 'GET', url: `http://localhost:${server.port}/books`, headers: {}, input: {} });
        await expect(make()(call('shop'))).rejects.toThrow('was not sent');
        await expect(make('shop')(call())).rejects.toThrow('was not sent');
        await expect(make('shop')(call('news'))).rejects.toThrow('was not sent');
        expect(heard).toBe(0);
        expect(await make()(call())).toEqual({ site: 'mine', heard: 1 });
        expect(await make('shop')(call('shop'))).toEqual({ site: 'mine', heard: 2 });
      } finally {
        await server.stop(true);
      }
    });
  }
});
