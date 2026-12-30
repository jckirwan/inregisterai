/** The site's own following and theme picker, over a socket the test speaks for. Built for the browser by `brand-reads.test.ts`. */
import { createRoot } from 'react-dom/client';
import { nameOfBrands } from '../../src/own-address.ts';

const sockets: FakeSocket[] = [];

class FakeSocket extends EventTarget {
  static readonly OPEN = 1;
  readonly readyState = 1;
  constructor() {
    super();
    sockets.push(this);
    setTimeout(() => this.dispatchEvent(new Event('open')), 0);
  }
  send(): void {}
  close(): void {}
  say(message: Record<string, unknown>): void {
    this.dispatchEvent(new MessageEvent('message', { data: JSON.stringify({ v: 1, version: 1, ...message }) }));
  }
}

Object.assign(window, {
  // The site's build writes this address in. Here it is read as the site starts.
  process: { env: { INREGISTER_URL: 'http://registry.test', BUILT_BRANDS: nameOfBrands(document.querySelector('style')?.textContent ?? '') } },
  WebSocket: FakeSocket,
  sendBrands(css: string, way: 'parts' | 'whole'): void {
    for (const socket of sockets) {
      if (way === 'whole') {
        // An older registry has no index, so the site asks for the whole sheet.
        socket.say({ type: 'error', key: 'brands:index' });
        socket.say({ type: 'state', key: 'brands', value: css });
      } else {
        socket.say({ type: 'state', key: 'brands:index', value: JSON.stringify({ parts: [['all', 'h1']] }) });
        socket.say({ type: 'state', key: 'brands:part:all', value: JSON.stringify({ hash: 'h1', value: css }) });
      }
    }
  },
});

// After the socket is in place, since the site starts to follow as soon as it is read.
const { SwitchBar } = await import('../../src/SwitchBar.tsx');
await import('../../src/live.ts');
const nothing = (): void => undefined;
createRoot(document.getElementById('root')!).render(<SwitchBar brand="a" language="en" scheme="auto" onBrand={nothing} onLanguage={nothing} onScheme={nothing} />);
