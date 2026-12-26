import { createContractLayer, definition } from '@inregister/web';

import { createClient } from '../../../generated/contract/client.ts';
import { chunks, modules } from '../../../generated/web/owners.ts';
import { followKey, onLiveApp, onReconnect, REGISTRY } from './live.ts';

/** The start of the names kept state is stored under, and of the channel tabs share it on. */
const KEEP_AS = 'inregister-react';

/**
 * The one contract layer of this app: shared state, activation of owners, actions, and the one cache of backend answers.
 * React only reads it, through the adapter. Nothing else here talks to the backend.
 * Built with a registry, the calls go to its stand-in backend. Otherwise they go to the one on the site's own address.
 */
export const layer = createContractLayer({
  client: createClient({ baseUrl: REGISTRY === '' ? '' : `${REGISTRY}/backend` }),
  state: definition.contract.state,
  actions: definition.contract.actions,
  calls: definition.contract.calls,
  constraints: definition.contract.constraints ?? {},
  ...(definition.plan === undefined ? {} : { plan: definition.plan }),
  modules,
  chunks,
  follow: followKey,
  keepAs: KEEP_AS,
});

// The backend may have said something while the connection was down. What it can signal is marked old.
onReconnect(() => layer.catchUp());

// The registry's app state, followed over the one live socket: tiers, page lists, and owners made of declarations alone
// change without a new build.
onLiveApp(({ contract, plan }) => layer.setContract(contract, plan));
