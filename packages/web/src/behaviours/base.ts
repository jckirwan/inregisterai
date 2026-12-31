/**
 * The behaviours base (0053): the product's own behaviours, registered with the web target whenever the runtime is. A
 * company's own come in through its cards and `registerOwnBlocks()`, the same way, held to the same check.
 */
import { behaviour as scrollTo } from './scroll-to.ts';
import { behaviour as watchInView } from './watch-in-view.ts';
import { behaviour as watchWidth } from './watch-width.ts';
import { registerBehaviour, type Behaviour } from './behaviour.ts';
import { behaviour as activeDescendant } from './active-descendant.ts';
import { behaviour as colourScheme } from './colour-scheme.ts';
import { behaviour as focusPlace } from './focus-place.ts';
import { behaviour as readingDirection } from './reading-direction.ts';
import { behaviour as watchValue } from './watch-value.ts';
import { behaviour as tellPointed } from './tell-pointed.ts';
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
import { behaviour as oneTrack } from './one-track.ts';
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
import { behaviour as countLeft } from './count-left.ts';
import { behaviour as dropFiles } from './drop-files.ts';
import { behaviour as listFiles } from './list-files.ts';
import { behaviour as unpickFile } from './unpick-file.ts';
import { behaviour as editKeys } from './edit-keys.ts';
import { behaviour as foldOverflow } from './fold-overflow.ts';
import { behaviour as fullScreen } from './full-screen.ts';
import { behaviour as gatherErrors } from './gather-errors.ts';
import { behaviour as holdUnsaved } from './hold-unsaved.ts';
import { behaviour as joinForm } from './join-form.ts';
import { behaviour as sendWhenFull } from './send-when-full.ts';
import { behaviour as keepApart } from './keep-apart.ts';
import { behaviour as keepAwake } from './keep-awake.ts';
import { behaviour as markInView } from './mark-in-view.ts';
import { behaviour as moveBetween } from './move-between.ts';
import { behaviour as openByItself } from './open-by-itself.ts';
import { behaviour as openContext } from './open-context.ts';
import { behaviour as panZoom } from './pan-zoom.ts';
import { behaviour as removeItem } from './remove-item.ts';
import { behaviour as resizeParts } from './resize-parts.ts';
import { behaviour as showAdded } from './show-added.ts';
import { behaviour as tagEntry } from './tag-entry.ts';
import { behaviour as tickRange } from './tick-range.ts';
import { behaviour as timeLeft } from './time-left.ts';
import { behaviour as toolbarRole } from './toolbar-role.ts';
import { behaviour as treeKeys } from './tree-keys.ts';
import { behaviour as checkOnLeave } from './check-on-leave.ts';
import { behaviour as fieldHelper } from './field-helper.ts';
import { behaviour as sendOnEnter } from './send-on-enter.ts';
import { behaviour as holdFocus } from './hold-focus.ts';
import { behaviour as revertAfter } from './revert-after.ts';
import { behaviour as advanceValue } from './advance-value.ts';
import { behaviour as tellArrival } from './tell-arrival.ts';
import { behaviour as slideMark } from './slide-mark.ts';
import { behaviour as shareBox } from './share-box.ts';
import { behaviour as tilt } from './tilt.ts';

export const BASE_BEHAVIOURS: readonly Behaviour[] = [activeDescendant, anchorPosition, copyText, countLeft, dialogRole, disclose, dismiss, dropFiles, editKeys, filter, focusRestore, foldOverflow, foldWhenNarrow, fullScreen, gatherErrors, gridCells, holdPage, holdPlace, holdTogether, holdUnsaved, hoverTip, joinForm, keepApart, keepAwake, listFiles, liveRegion, liveValue, markBusy, markCurrent, markInView, menuRole, menubarRole, moveBetween, oneTrack, openAtLast, openContext, panZoom, pickOne, pickOption, pressOne, removeItem, reorder, resizeParts, rovingFocus, scrollToTop, selectOne, sendWhenFull, shareLink, shortcut, showAdded, skipOffscreen, slides, swipeDismiss, tagEntry, tickRange, timeLeft, timedDismiss, trapFocus, treeKeys, typeAhead, unpickFile, withinCount, openByItself, toolbarRole, checkOnLeave, fieldHelper, sendOnEnter, holdFocus, revertAfter, advanceValue, tellArrival, slideMark, shareBox, tilt, scrollTo, watchInView, watchWidth, colourScheme, focusPlace, readingDirection, watchValue, tellPointed];

/** Registers the base. Safe to call more than once. */
export function registerBaseBehaviours(): void {
  for (const one of BASE_BEHAVIOURS) registerBehaviour(one);
}
