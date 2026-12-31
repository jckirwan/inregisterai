/**
 * Everything `@inregister/web` offers that does not carry a definition of its own.
 *
 * `index.ts` adds the sample definition and the generated list of registrations for the product's demos.
 * A release is built from this file instead, so an app built on a release hands over its own definition.
 */
export { IrBlock, reflect } from './blocks/base.ts';
export { blockTag, registeredBlocks } from './blocks/register.ts';
export { behaviourNamed, registerBehaviour, registeredBehaviours, tabbable } from './behaviours/behaviour.ts';
export type { Attached, Behaviour, BehaviourContext, Item, ItemsChange } from './behaviours/behaviour.ts';
export { BASE_BEHAVIOURS } from './behaviours/base.ts';
export { COLOR_SCHEME_SCRIPT } from './behaviours/colour-scheme.ts';

export { findPage, isPageCard, isRightToLeft } from './lookup.ts';
export { documentTitle, pageHeading } from './title.ts';
export type { WebBlockCard, WebCard, WebContract, WebDefinition, WebPageCard } from './definition.ts';

export { defaultDefinition, useDefinition } from './defaults.ts';
export { contentProblems, drawPage, renderPage, stateReads } from './render/render-page.ts';
export type { ActionRequest, DrawnPage, RenderPageOptions } from './render/render-page.ts';
export { drawBlock, drawBlocks } from './render/draw-block.ts';
export type { BlockOnPage, BlockSettings, DrawBlockOptions } from './render/draw-block.ts';
export { blockProblems, piecesOfBlock } from './render/block-page.ts';
export type { BlockProblem, GivenBlock, PlaceInSlot, SlottedBlock } from './render/block-page.ts';
export { IrPage, definePage } from './render/page-element.ts';
export { moveDrawnPage } from './early-press.ts';
export { pagePlace } from './render/places.ts';
export type { DataDetail } from './render/page-element.ts';
export type { CallStatus } from './render/bindings.ts';
export { cardsReached, pageFingerprint, whyNotDrawable } from './render/uses.ts';
export { KEEP_LIMIT, keep, kept, keptKey, take } from './last-good.ts';
export type { Drawable, Keeper } from './last-good.ts';
export { resolveBind,resolveText, resolveValue } from './render/resolve.ts';
export type { Language, Scope } from './render/resolve.ts';

export type { Connector, ConnectorRequest } from './contract/connector.ts';
export { createContractLayer } from './contract/layer.ts';
export type { Plan } from '@inregister/definition/plan';
export type { LiveCall, LiveSink } from './contract/live.ts';
export { gatewayStreams } from './contract/gateway-live.ts';
export type { GatewayStreamOptions } from './contract/gateway-live.ts';
export type { ActionOutcome, ContractClient, ContractLayer, ContractLayerOptions, RunRequest } from './contract/layer.ts';
export { RETRY_GAP, createActivation } from './contract/activation.ts';
export type { Activation, Answer, Gate, OwnerContext, OwnerModule, Reason, Report } from './contract/activation.ts';
export { DEFAULT_CALL_WAIT, DEFAULT_FRESH, createCache, stableText } from './contract/cache.ts';
export type { Cache, CacheClient, CacheOptions, QueryHandle, QuerySnapshot } from './contract/cache.ts';
export { collectFields } from './contract/fields.ts';
export { applySets, createStore, initialState, stateAt, withStateAt } from './contract/store.ts';
export { createKeeper, keepAndShare, readKept } from './contract/keep.ts';
export type { ContractState, SetSources, Store } from './contract/store.ts';
export { readAddress, stateForAddress, writeAddress } from './contract/address-bar.ts';
export type { AddressHost } from './contract/address-bar.ts';
export { OVERLAY_OPEN_ATTRIBUTE, createOverlayStack, overlayStack } from './contract/overlays.ts';
export type { OpenAnswer, OverlayEntry, OverlayHost, OverlayReport, OverlayStack } from './contract/overlays.ts';

export { clickedRoute, inSiteRoute, routeOf } from './routing.ts';
export { inputOf, pageInputs } from './contract/input.ts';

export { isSafeAddress, pictureAddressProblem } from './address.ts';
export type { ContentPicture } from './blocks/image.ts';
export { followRegistry } from './follow.ts';
export { followDefinition } from './follow-definition.ts';
export type { FollowDefinitionOptions, LiveApp } from './follow-definition.ts';
export type { Following } from './follow.ts';
export { followBrand } from './follow-brand.ts';
export type { FollowBrandOptions, ReadSetting } from './follow-brand.ts';
export { adoptInstalled, checkStylesheets, installBlocksStylesheet, pageWideRules, stylesheetMode, stylesReady } from './stylesheet.ts';
export type { StylesheetMode, StylesheetOptions, StylesheetRoot } from './stylesheet.ts';
export { addressText, claimId, handleId } from './handles.ts';
export type { PartAddress } from './handles.ts';
export type { RuntimeMode } from './mode.ts';
export { MIRRORED_ATTRIBUTES, mountPart } from './part.ts';
export type { Part, PartOptions } from './part.ts';
export { RELEASE_VERSION } from './release.ts';
export type { FollowOptions, RegistryState } from './follow.ts';
export type { RichBlock, RichHeading, RichListKind, RichParagraph, RichPart, RichText } from './blocks/rich-text.ts';
export type { ContentfulOptions } from './adapters/contentful.ts';
export { fromContentfulAsset, fromContentfulRichText } from './adapters/contentful.ts';

export { HELPERS, runHelper } from './helpers.ts';
export type { HelperCode } from './helpers.ts';
