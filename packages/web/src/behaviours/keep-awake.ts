import { truth, type Behaviour } from './behaviour.ts';

/**
 * `keep-awake`: while `active`, the device does not dim or lock its screen for want of a touch, as when a person follows a recipe or
 * shows a ticket at a door. The browser lets go of the screen when the page goes to the background, so it is asked again when the
 * page comes back, with nothing said. `awake` is raised with true once the screen is held, and with false when the browser cannot hold
 * it, will not, or lets go of it by itself, as when the battery is low, so a button never says what is not so. It lets go as soon as `active` ends or the atom leaves the page.
 */
export const behaviour: Behaviour = {
  name: 'keep-awake',
  attach(context) {
    const doc = context.element.ownerDocument;
    let active = false;
    let asking = false;
    let lock: WakeLockSentinel | undefined;
    const say = (awake: boolean): void => void context.raise('awake', { awake });
    const letGo = (): void => {
      const held = lock;
      lock = undefined;
      void held?.release().catch(() => undefined);
    };
    const ask = async (): Promise<void> => {
      const locks = globalThis.navigator?.wakeLock;
      if (!active || asking || lock !== undefined || doc.visibilityState !== 'visible') return;
      if (locks === undefined) return say(false);
      asking = true;
      try {
        const got = await locks.request('screen');
        got.addEventListener('release', () => {
          if (lock !== got) return;
          lock = undefined;
          if (active && doc.visibilityState === 'visible') say(false);
        });
        lock = got;
        if (active) say(true);
        else letGo();
      } catch {
        if (active) say(false);
      } finally {
        asking = false;
      }
    };
    const back = (): void => void ask();
    doc.addEventListener('visibilitychange', back);
    return {
      update(reads) {
        active = truth(reads['active']);
        if (active) void ask();
        else letGo();
      },
      detach() {
        active = false;
        letGo();
        doc.removeEventListener('visibilitychange', back);
      },
    };
  },
};
