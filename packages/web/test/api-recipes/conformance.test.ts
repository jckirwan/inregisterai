import type { Connector } from '../../src/contract/connector.ts';
import { proveConnector } from './conformance.ts';
import type { Asked, Wire } from './conformance.ts';

/** The smallest connector there is, so the helper itself is known to work. */
const plain: Connector = async request => {
  const response = await fetch(request.url, {
    method: request.method,
    headers: request.headers,
    ...(request.body === undefined ? {} : { body: request.body }),
    ...(request.signal === undefined ? {} : { signal: request.signal }),
  });
  if (!response.ok) throw Object.assign(new Error('refused'), { status: response.status });
  return response.status === 204 ? undefined : response.json();
};
proveConnector('plain fetch', { make: () => plain });

/** A tool that names a call in the body and always answers 200, as GraphQL does. */
const wire: Wire = {
  read: ({ body }) => JSON.parse(body) as Asked,
  write: (_asked, { status, body }) => ({ status: 200, body: body === undefined ? { problem: { status } } : { data: body } }),
};
proveConnector('one address for every call', {
  wire,
  make: ({ address }) => async request => {
    const response = await fetch(address, { method: 'POST', body: JSON.stringify({ name: request.name, input: request.input }), ...(request.signal === undefined ? {} : { signal: request.signal }) });
    const { data, problem } = (await response.json()) as { data?: unknown; problem?: { status: number } };
    if (problem !== undefined) throw Object.assign(new Error('refused'), problem);
    return data;
  },
});
