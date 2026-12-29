/**
 * The behaviours base (0053): the product's own behaviours, registered with the web target whenever the runtime is. A
 * company's own come in through its cards and `registerOwnBlocks()`, the same way, held to the same check.
 */
import { registerBehaviour, type Behaviour } from './behaviour.ts';
import { behaviour as activeDescendant } from './active-descendant.ts';
import { behaviour as anchorPosition } from './anchor-position.ts';
import { behaviour as copyText } from './copy-text.ts';
import { behaviour as dialogRole } from './dialog-role.ts';
import { behaviour as disclose } from './disclose.ts';
import { behaviour as dismiss } from './dismiss.ts';
import { behaviour as filter } from './filter.ts';
import { behaviour as focusRestore } from './focus-restore.ts';
import { behaviour as foldWhenNarrow } from './fold-when-narrow.ts';
import { behaviour as gridCells } from './grid-cells.ts';
import { behaviour as holdPage } from './hold-page.ts';
import { behaviour as holdTogether } from './hold-together.ts';
import { behaviour as hoverTip } from './hover-tip.ts';
import { behaviour as liveRegion } from './live-region.ts';
import { behaviour as liveValue } from './live-value.ts';
import { behaviour as markBusy } from './mark-busy.ts';
import { behaviour as holdPlace } from './hold-place.ts';
import { behaviour as withinCount } from './within-count.ts';
import { behaviour as markCurrent } from './mark-current.ts';
import { behaviour as menuRole } from './menu-role.ts';
import { behaviour as menubarRole } from './menubar-role.ts';
import { behaviour as openAtLast } from './open-at-last.ts';
import { behaviour as pickOne } from './pick-one.ts';
import { behaviour as pickOption } from './pick-option.ts';
import { behaviour as pressOne } from './press-one.ts';
import { behaviour as reorder } from './reorder.ts';
import { behaviour as rovingFocus } from './roving-focus.ts';
import { behaviour as selectOne } from './select-one.ts';
import { behaviour as scrollToTop } from './scroll-to-top.ts';
import { behaviour as shareLink } from './share-link.ts';
import { behaviour as shortcut } from './shortcut.ts';
import { behaviour as skipOffscreen } from './skip-offscreen.ts';
import { behaviour as slides } from './slides.ts';
import { behaviour as swipeDismiss } from './swipe-dismiss.ts';
import { behaviour as timedDismiss } from './timed-dismiss.ts';
import { behaviour as trapFocus } from './trap-focus.ts';
import { behaviour as typeAhead } from './type-ahead.ts';

export const BASE_BEHAVIOURS: readonly Behaviour[] = [activeDescendant, anchorPosition, copyText, dialogRole, disclose, dismiss, filter, focusRestore, foldWhenNarrow, gridCells, holdPage, holdPlace, holdTogether, hoverTip, liveRegion, liveValue, markBusy, markCurrent, menubarRole, menuRole, openAtLast, pickOne, pickOption, pressOne, reorder, rovingFocus, scrollToTop, selectOne, shareLink, shortcut, skipOffscreen, slides, swipeDismiss, timedDismiss, trapFocus, typeAhead, withinCount];

/** Registers the base. Safe to call more than once. */
export function registerBaseBehaviours(): void {
  for (const one of BASE_BEHAVIOURS) registerBehaviour(one);
}
