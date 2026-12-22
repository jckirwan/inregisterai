/** A page for the visitor's tests (0075): a text field, an answer of a visitor's call, and a dialog holding a local value. */
import { join } from 'node:path';
import { loadDefinition } from '@inregister/definition';
import type { Definition } from '@inregister/definition';
import { webBundle } from '../../../generate/src/web.ts';

const bind = (path: string): { $bind: string } => ({ $bind: path });
const words = { shape: 'plain', required: true, purpose: 'Words.' };

export function visitorBundle(needs: boolean): unknown {
  const sample = loadDefinition(join(import.meta.dir, '..', '..', '..', '..', 'definition'));
  const home = sample.entries['team-page'];
  const dialog = {
    name: 'edit-dialog', level: 'block', kind: 'composition', purpose: 'Marks.', text: { title: words, mark: words, marked: words }, local: { marked: { shape: { type: 'boolean' }, start: false } },
    composition: [{ use: 'overlay', handle: 'window', props: { labelledby: bind('handle.title') }, slots: { body: [
      { use: 'heading', handle: 'title', props: { rank: 2 }, text: { text: bind('text.title') } },
      { use: 'text', when: bind('local.marked'), text: { text: bind('text.marked') } },
      { use: 'button', text: { label: bind('text.mark') }, on: { press: { set: { 'local.marked': true } } } },
    ] } }],
  };
  const composition = [
    { use: 'text-field', props: { name: 'note' }, text: { label: 'Note' } },
    { use: 'text', text: { text: bind('data.me.name') } },
    { use: 'button', text: { label: 'Edit' }, on: { press: { open: 'edit' } } },
    { use: 'button', text: { label: 'Send' }, on: { press: { action: 'send' } } },
    { use: 'edit-dialog', handle: 'edit', text: { title: 'Edit', mark: 'Mark this', marked: 'This is marked' } },
  ];
  return webBundle({
    ...sample,
    manifest: { ...sample.manifest, signIn: 'step-page' },
    entries: {
      ...sample.entries,
      'edit-dialog': dialog,
      'step-page': { ...home, name: 'step-page', route: '/step', data: {}, composition: [{ use: 'text', text: { text: 'Please sign in' } }] },
      'team-page': { ...home, ...(needs ? { needs: 'signed-in' } : {}), data: { me: { call: 'me.get' } }, composition },
    },
    contract: {
      ...sample.contract,
      apis: { account: { purpose: 'Accounts.', base: { $setting: 'account.url' }, session: { source: 'visitor-session' } } },
      calls: {
        ...sample.contract.calls,
        'me.get': { purpose: 'Me.', backend: { method: 'GET', path: '/me', api: 'account' }, returns: { type: 'object', properties: { name: { type: 'string' } } } },
        'me.send': { purpose: 'Sends.', backend: { method: 'POST', path: '/m', api: 'account' }, takes: { type: 'object', properties: { note: { type: 'string' } }, required: ['note'] }, returns: { type: 'object' } },
      },
      actions: { ...sample.contract.actions, send: { purpose: 'Sends the note.', call: 'me.send' } },
    },
  } as unknown as Definition);
}
