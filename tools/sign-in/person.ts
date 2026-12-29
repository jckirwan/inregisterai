/** A person at the provider's own pages: the settings' one, who types a name and a password, or a real one at the window. */
import type { Page } from 'playwright';
import type { Person } from './settings.ts';

const PASSWORD = 'input[type="password"]:visible';
const NAME = ['input[autocomplete~="username"]', 'input[type="email"]', 'input[name="username"]', 'input[name="identifier"]', 'input[name="loginfmt"]'].map(one => `${one}:visible`).join(', ');
const BUTTON = 'button[type="submit"]:visible, input[type="submit"]:visible';
const TYPED_WAIT = 60_000;
/** A person needs time, for a second factor above all. */
const BY_HAND_WAIT = 5 * 60_000;

const at = (page: Page): string => {
  const { host, pathname } = new URL(page.url());
  return `${host}${pathname}`;
};

/**
 * Stays until the browser is back on the site. With a person, it types their name and password, each once: a password that is
 * asked for twice was wrong, and an account is locked by trying again. To `leave`, it presses the one button a provider may ask
 * to be pressed. With neither, someone does it by hand.
 */
export async function signInAt(page: Page, site: string, person: Person | undefined, say: (line: string) => void, doing: 'sign in' | 'leave' = 'sign in'): Promise<void> {
  const byHand = person === undefined && doing === 'sign in';
  let named = false;
  let typed = 0;
  let pressed = 0;
  if (byHand && new URL(page.url()).origin !== site) say('  Sign in at the window that opened. It waits five minutes.');
  for (const end = Date.now() + (byHand ? BY_HAND_WAIT : TYPED_WAIT); Date.now() < end; await Bun.sleep(300)) {
    if (new URL(page.url()).origin === site) {
      await page.waitForLoadState('load');
      if (new URL(page.url()).origin === site) return;
    }
    if (byHand) continue;
    try {
      if (doing === 'leave') {
        const button = page.locator(BUTTON);
        if (Date.now() - pressed > 5000 && (await button.count()) === 1) {
          pressed = Date.now();
          await button.click({ timeout: 2000 });
        }
        continue;
      }
      const { user, password } = person as Person;
      const [name, secret] = [page.locator(NAME).first(), page.locator(PASSWORD).first()];
      if (await secret.isVisible()) {
        // The page just sent may still be there for a moment.
        if (typed > 0 && Date.now() - typed < 5000) continue;
        if (typed > 0) throw new Refused(`The provider asks for the password again at ${at(page)}. Is the one in the settings right?`);
        if (await name.isVisible()) await name.fill(user, { timeout: 2000 });
        await secret.fill(password, { timeout: 2000 });
        typed = Date.now();
        await secret.press('Enter', { timeout: 2000 });
      } else if (!named && (await name.isVisible())) {
        await name.fill(user, { timeout: 2000 });
        named = true;
        await name.press('Enter', { timeout: 2000 });
      }
    } catch (problem) {
      // The page went on while it was being read. Only what is said here on purpose stops the run.
      if (problem instanceof Refused) throw problem;
    }
  }
  throw new Error(`The browser is still at ${at(page)}. ${byHand ? 'Nobody finished the sign-in.' : 'The provider asks for something this cannot answer, such as a second factor. Leave the user and password out of the settings, and sign in by hand with --by-hand.'}`);
}

class Refused extends Error {}
