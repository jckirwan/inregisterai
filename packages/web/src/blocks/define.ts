// The generator wrote one `register` call here for every coded card in the definition, the product's own and a company's alike.
import '../../../../generated/web/registered.ts';
import { defineRegistered } from './register.ts';

/** Defines every registered block as a custom element. Safe to call more than once. */
export function defineBlocks(registry: CustomElementRegistry = customElements): void {
  defineRegistered(registry);
}
