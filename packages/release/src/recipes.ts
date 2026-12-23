import { cpSync } from 'node:fs';
import { relative } from 'node:path';

/** Pictures, tests and installed packages: what a site does not need from a recipe's folder. */
const LEFT_BEHIND = /\.(png|webp)$|\.(test|spec)\.[cm]?[jt]sx?$|(^|[\\/])(shots|test|tests|__tests__|node_modules)($|[\\/])/;

/** Copies the recipes into a release: the cards, the notes and, for api and sign-in recipes, the code a site adds. */
export function copyRecipes(from: string, to: string): void {
  cpSync(from, to, { recursive: true, filter: source => !LEFT_BEHIND.test(relative(from, source)) });
}
