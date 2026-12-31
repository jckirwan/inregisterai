/** `node:path` for the browser build: paths with `/`, resolved from `/`. */
export const sep = '/';

function normal(path: string): string[] {
  const parts: string[] = [];
  for (const part of path.split('/')) {
    if (part === '' || part === '.') continue;
    if (part === '..' && parts.length > 0 && parts.at(-1) !== '..') parts.pop();
    else parts.push(part);
  }
  return parts;
}

export const isAbsolute = (path: string): boolean => path.startsWith('/');

export function join(...parts: string[]): string {
  const whole = parts.filter(part => part !== '').join('/');
  if (whole === '') return '.';
  const found = normal(whole).filter((part, at) => !(isAbsolute(whole) && at === 0 && part === '..')).join('/');
  return isAbsolute(whole) ? `/${found}` : found || '.';
}

export function resolve(...parts: string[]): string {
  let whole = '';
  for (let at = parts.length - 1; at >= 0 && !isAbsolute(whole); at -= 1) if (parts[at] !== '') whole = whole === '' ? parts[at]! : `${parts[at]}/${whole}`;
  return `/${normal(whole).filter(part => part !== '..').join('/')}`;
}

export function relative(from: string, to: string): string {
  const a = normal(resolve(from));
  const b = normal(resolve(to));
  let same = 0;
  while (same < a.length && same < b.length && a[same] === b[same]) same += 1;
  return [...a.slice(same).map(() => '..'), ...b.slice(same)].join('/');
}

export function dirname(path: string): string {
  const cut = path.replace(/\/+$/, '').lastIndexOf('/');
  if (cut === -1) return '.';
  return cut === 0 ? '/' : path.slice(0, cut);
}

export function basename(path: string, ending = ''): string {
  const name = path.replace(/\/+$/, '').split('/').at(-1) ?? '';
  return ending !== '' && name !== ending && name.endsWith(ending) ? name.slice(0, -ending.length) : name;
}

export function extname(path: string): string {
  const name = basename(path);
  const dot = name.lastIndexOf('.');
  return dot > 0 ? name.slice(dot) : '';
}
