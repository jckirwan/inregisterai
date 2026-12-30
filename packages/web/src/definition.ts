import type { Action, AnswerMap, Api, BehaviourCard, BlockCard, Call, Constraint, Formatter, Helper, IconNode, Manifest, PageCard, StateSlice, Words } from '@inregister/definition';
import type { Plan } from '@inregister/definition/plan';
import type { PieceIndex } from '@inregister/definition/pieces';
import bundle from '../../../generated/web/definition.json';
import { useDefinition } from './defaults.ts';

/** What only people and tools read may be missing: a bundle carries what a page needs to draw (0143). */
type ForPages<T, Said extends keyof T> = Omit<T, Said> & Partial<Pick<T, Said>>;

/** A card as the web bundle carries it: without the path it was read from, or what it says for people and tools. */
export type WebBlockCard = ForPages<Omit<BlockCard, 'file'>, 'purpose'>;
export type WebPageCard = ForPages<Omit<PageCard, 'file'>, 'purpose'>;
export type WebCard = WebBlockCard | WebPageCard;
export type WebHelper = ForPages<Helper, 'purpose' | 'cases'>;

/** The part of the contract the web needs: calls, actions and shared state. */
export interface WebContract {
  readonly calls: Readonly<Record<string, Call>>;
  readonly actions: Readonly<Record<string, Action>>;
  readonly state: Readonly<Record<string, StateSlice>>;
  /** What an action's `must` names (0125). Left out when the definition has none. */
  readonly constraints?: Readonly<Record<string, Constraint>>;
  /** The registered maps from an answer to a block's shape: what each is for and what it gives. Their code comes from the site. */
  readonly maps?: Readonly<Record<string, AnswerMap>>;
  /** The other APIs and their session sources (0060). Only in a bundle whose definition uses a gateway or sign-in. */
  readonly apis?: Readonly<Record<string, Api>>;
}

/** One icon set as the web bundle carries it: only the icons the definition draws, keyed by shared name (a pin by `set:name`). */
export interface WebIconSet {
  readonly style: 'line' | 'fill';
  readonly viewBox: string;
  /** Keys (shared names, or `set:name` for a pin) of the icons that turn round in a language read right to left. */
  readonly flip: readonly string[];
  readonly icons: Readonly<Record<string, readonly IconNode[]>>;
}

/** The icons a site can draw: each set some brand picks, or some pin names, and the set each brand draws from. */
export interface WebIcons {
  readonly sets: Readonly<Record<string, WebIconSet>>;
  /** brands[brand id] is the name of the set that brand draws from. */
  readonly brands: Readonly<Record<string, string>>;
  /** The base set, whose names are the shared names. */
  readonly base: string;
  /** The base set's older names, each with the shared name it stands for (`close` is `x`). */
  readonly aliases: Readonly<Record<string, string>>;
}

/**
 * The fonts a site loads. The faces themselves are `@font-face` rules in the brand stylesheet; this says where the
 * files are and which few each brand's first screen preloads.
 */
export interface WebFonts {
  /** Put before `/assets/files/<sha256>.woff2`. Empty means the site's own address, which proxies to the registry. */
  readonly base: string;
  /** preload[brand id] is the addresses that brand's first screen needs: its body and heading faces, Latin, upright. */
  readonly preload: Readonly<Record<string, readonly string[]>>;
}

/** One picture of an image: where it is served from, and the size it is drawn at, so the page keeps room for it. */
export interface WebImageVariant {
  readonly url: string;
  readonly width: number;
  readonly height: number;
}

/**
 * One registered image. A page asks for it by name. `alt` is the key of the shared word that says what it shows; a
 * decorative image has none and is hidden from screen readers. `variants.default` is every brand's picture, and a key
 * that is a brand id is that brand's own.
 */
export interface WebImage {
  readonly alt?: string;
  readonly decorative?: true;
  readonly variants: Readonly<Record<string, WebImageVariant>>;
}

/** The images a site can draw, by name. */
export interface WebImages {
  readonly items: Readonly<Record<string, WebImage>>;
}

/** Everything in `generated/web/definition.json`. */
export interface WebDefinition {
  /** The hashes of the pieces this was built with (0124). `generate` writes it; a registry's `definition` key has none. */
  readonly index?: PieceIndex;
  /** True where the site is fixed at build time (0089): it holds what its pages reach, and follows no registry. */
  readonly fixed?: boolean;
  readonly manifest: Manifest;
  readonly entries: Readonly<Record<string, WebCard>>;
  readonly words: Readonly<Record<string, Words>>;
  /** content[key][language] */
  readonly content: Readonly<Record<string, Readonly<Record<string, unknown>>>>;
  readonly contract: WebContract;
  /** What the registry knows before anything loads: the owners of state, the tiers, and what each page activates and warms. Missing from an older bundle. */
  readonly plan?: Plan;
  /** Named helpers: their shapes, and the steps of a site's own (0084). The product's code is in `helpers.ts`. */
  readonly helpers: Readonly<Record<string, WebHelper>>;
  /** Named formatters (0067): a kind and its settings each. The code for each kind is in `format.ts`. Missing from a bundle written before formatters. */
  readonly formatters?: Readonly<Record<string, ForPages<Formatter, 'purpose' | 'cases'>>>;
  /** The icons in use, in each set a brand draws from. Missing from a bundle written before icon sets. */
  readonly icons?: WebIcons;
  /** The fonts the brands use. Missing from a bundle written before fonts. */
  readonly fonts?: WebFonts;
  /** The registered images, by name. Missing from a bundle written before images. */
  readonly images?: WebImages;
  /** Every behaviour's card, by name (0053): what each reads, so the runtime knows which reads are parts, and whether it works over what its atom holds. Missing from a bundle written before behaviours. */
  readonly behaviours?: Readonly<Record<string, ForPages<Omit<BehaviourCard, 'file'>, 'purpose'>>>;
  /** The named looks of each block (0063): variants[block][name] is the settings that variant sets. Missing where no block has one. */
  readonly variants?: Readonly<Record<string, Readonly<Record<string, Readonly<Record<string, unknown>>>>>>;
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
