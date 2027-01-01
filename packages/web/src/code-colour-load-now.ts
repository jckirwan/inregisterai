/** The colouring of code, there at once: for a server, which draws a page in one go, and for tests. */
import * as colour from './code-colour.ts';
import { held } from './code-colour-load.ts';

held.colour = colour;
