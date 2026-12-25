import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

/** True while the process with this id is running. */
function running(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === 'EPERM';
  }
}

/**
 * Keeps `folder` for this build until the process ends. Making a folder is all-or-nothing, so of two builds only one makes
 * the lock; the other waits until it is gone. A build that died leaves its lock behind, and the next takes it over once
 * that build's process is no longer running.
 */
export function holdFolder(folder: string): void {
  const lock = `${folder}.lock`;
  const owner = join(lock, 'pid');
  mkdirSync(dirname(lock), { recursive: true });
  for (;;) {
    try {
      mkdirSync(lock);
      writeFileSync(owner, String(process.pid));
      break;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
    }
    // The lock's owner may not have written its id yet: wait for it, never take the lock from a build still starting.
    const pid = existsSync(owner) ? Number(readFileSync(owner, 'utf8')) : 0;
    if (pid > 0 && !running(pid)) rmSync(lock, { recursive: true, force: true });
    else Bun.sleepSync(50);
  }
  process.on('exit', () => rmSync(lock, { recursive: true, force: true }));
}
