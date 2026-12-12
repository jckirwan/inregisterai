// The generator wrote `registerOwnBlocks()` here: one `register` call for every coded card in the definition, the product's own and a company's alike.
import { registerOwnBlocks } from '../../../../generated/web/registered.ts';
import { defineRegistered } from './register.ts';

/** Defines every registered block as a custom element. Safe to call more than once. */
export function defineBlocks(registry: CustomElementRegistry = customElements): void {
  registerOwnBlocks();
  defineRegistered(registry);
}
