import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

/** The React major the site asks for, from the nearest package.json that names it. */
export function reactMajor(folder: string): number | undefined {
  for (let at = resolve(folder); ; at = dirname(at)) {
    const file = join(at, 'package.json');
    if (existsSync(file)) {
      try {
        const pkg = JSON.parse(readFileSync(file, 'utf8')) as { dependencies?: Record<string, unknown>; peerDependencies?: Record<string, unknown> };
        const version = pkg.dependencies?.['react'] ?? pkg.peerDependencies?.['react'];
        const major = typeof version === 'string' ? /^[\^~>=v\s]*(\d+)\./.exec(version)?.[1] : undefined;
        if (version !== undefined) return major === undefined ? undefined : Number(major);
      } catch {
        return undefined;
      }
    }
    if (dirname(at) === at) return undefined;
  }
}
