import type { Action, BlockCard, Call, Helper, Manifest, PageCard, StateSlice, Words } from '@inregister/definition';
import bundle from '../../../generated/web/definition.json';
import { useDefinition } from './defaults.ts';

/** A card as the web bundle carries it: the same card, without the path it was read from. */
export type WebBlockCard = Omit<BlockCard, 'file'>;
export type WebPageCard = Omit<PageCard, 'file'>;
export type WebCard = WebBlockCard | WebPageCard;

/** The part of the contract the web needs: calls, actions and shared state. */
export interface WebContract {
  readonly calls: Readonly<Record<string, Call>>;
  readonly actions: Readonly<Record<string, Action>>;
  readonly state: Readonly<Record<string, StateSlice>>;
}

/** Everything in `generated/web/definition.json`. */
export interface WebDefinition {
  readonly manifest: Manifest;
  readonly entries: Readonly<Record<string, WebCard>>;
  readonly words: Readonly<Record<string, Words>>;
  /** content[key][language] */
  readonly content: Readonly<Record<string, Readonly<Record<string, unknown>>>>;
  readonly contract: WebContract;
  /** Named helpers: their shapes and worked cases. The code is in `helpers.ts`. */
  readonly helpers: Readonly<Record<string, Helper>>;
}

/**
 * The generated definition, typed.
 *
 * The generator wrote this file from a checked definition, so its shape is trusted here.
 * TypeScript reads JSON strings as `string`, not as the narrower names, hence the one cast.
 */
export const definition = bundle as unknown as WebDefinition;

// The sample is what the product's own demos draw when they hand nothing over.
useDefinition(definition);

export { findPage, isPageCard, isRightToLeft } from './lookup.ts';
