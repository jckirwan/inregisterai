import { join } from 'node:path';
import { loadDefinition } from '@inregister/definition';

/** Every helper card of the sample definition, which are the product's. */
export const SAMPLE_HELPERS = loadDefinition(join(import.meta.dir, '..', '..', '..', 'definition')).helpers;
