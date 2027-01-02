import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { applyOverlay, check, readOverlay, summarize } from '../src/index.ts';
import { ROOT, SAMPLE, codes, WHOLE_CHECK_LIMIT } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

const MISTAKES = join(ROOT, 'examples', 'mistakes');
const CLI = join(ROOT, 'packages', 'check', 'src', 'cli.ts');

/** Each mistake file and exactly the codes it must raise. */
const EXPECTED: Readonly<Record<string, readonly string[]>> = {
  // Constraints and their words (0125).
  'slice-starts-against-its-rule.json': ['IR682'],
  'file-kinds-by-their-endings.json': ['IR679'],
  'closed-days-from-a-call-that-changes.json': ['IR684'],
  'constraint-that-is-not-there.json': ['IR677'],
  // Canned answers.
  'canned-answer-that-drifted.json': ['IR686'],
  'must-on-an-input-not-taken.json': ['IR678'],
  'constraint-with-a-rule-of-its-own.json': ['IR679'],
  'constraint-on-the-wrong-type.json': ['IR680'],
  'constraint-matches-no-input.json': ['IR681'],
  'constraint-with-no-words.json': ['IR226'],
  'mask-with-words-in-it.json': ['IR230'],
  'required-set-of-boxes.json': ['IR328'],
  'bind-path-too-long.json': ['IR302', 'IR329'],
  'constraint-word-with-a-blank-not-filled.json': ['IR227'],
  'field-rule-that-disagrees-with-its-constraint.json': ['IR683'],
  'hand-rolled-button.json': ['IR101'],
  'filter-on-a-field-that-is-not-there.json': ['IR320'],
  'short-value-in-a-long-step.json': ['IR321'],
  // A window that opens by itself (0177).
  'popup-that-does-more-than-open.json': ['IR192'],
  'popup-with-no-way-out.json': ['IR193'],
  'popup-that-is-an-alert.json': ['IR194'],
  'popup-with-no-moment.json': ['IR195'],
  'recomposed-pricing.json': ['IR402'],
  'typed-in-words.json': ['IR201'],
  // The new word is also not used by any page yet, so IR214 warns beside the two errors.
  'missing-spanish.json': ['IR210', 'IR210', 'IR214'],
  'unused-word.json': ['IR214'],
  // One listed key is a word that was renamed, so the list names nothing; the renamed word is then unused.
  'app-word-renamed.json': ['IR214', 'IR217'],
  // Layout carried in the words: a word of one non-breaking space, in each language (#294).
  'word-only-spaces.json': ['IR218', 'IR218', 'IR218'],
  'unreadable-brand.json': ['IR505'],
  // A brand's dark side (0130).
  'side-of-no-brand.json': ['IR538'],
  'side-sets-a-new-setting.json': ['IR539'],
  'dark-side-changes-a-size.json': ['IR540'],
  'dark-side-says-light.json': ['IR541'],
  // A brand's more contrast sides (0130).
  'contrast-side-changes-a-size.json': ['IR543'],
  'contrast-side-thins-a-line.json': ['IR544'],
  'contrast-side-lowers-a-pair.json': ['IR545'],
  'dark-contrast-side-with-no-dark-side.json': ['IR546'],
  'dark-side-unreadable.json': ['IR505'],
  // Dark words on a light panel can be read, so only this says it (0146).
  'dark-side-with-a-light-panel.json': ['IR547'],
  'smaller-tap-for-a-finger.json': ['IR542'],
  // An allowance with no reason allows nothing (0082).
  'small-words-with-no-reason.json': ['IR512', 'IR527'],
  // The page colour is no longer a colour the check can read, so IR506 warns once for each floor that sits on it.
  'brand-value-with-css.json': [...Array(91).fill('IR506'), ...Array(7).fill('IR509'), 'IR514'],
  'unreadable-brand-oklch.json': ['IR505'],
  // A press look follows the hover look unless a brand sets it, so each broken hover pair breaks its press pair too. Brand A
  // has a page backdrop, so the two pale edges fail again where its glows meet.
  'button-hover-unreadable.json': Array(6).fill('IR505'),
  'wash-action-unreadable.json': ['IR505'],
  'toned-tick-lost-on-a-card.json': ['IR505', 'IR505'],
  // Brand A's dark side has a deep wash of its own, so the light end fails there too (0146).
  'wash-gradient-end-unreadable.json': ['IR505', 'IR505'],
  // Each floor that sits on the page is measured again where the glows meet: here the edge of a disabled control and accent words.
  'backdrop-too-strong.json': ['IR505', 'IR505'],
  'scrim-too-weak.json': ['IR505', 'IR505', 'IR505'],
  'backdrop-not-a-colour.json': ['IR518', 'IR518', 'IR518'],
  // Each floor on the page is measured where brand A's dark grain is strongest, on the bare page and on its glows.
  // Brand A's more contrast side is measured on the grain too, where two more colours fall under 7 (0130).
  'grain-too-strong.json': [...Array(10).fill('IR505'), 'IR518'],
  // IR509 comes once for each floor that sits on the page colour.
  'see-through-page-colour.json': Array(98).fill('IR509'),
  // IR607 comes once for each page that uses the call: the how-it-works page and the pricing page.
  'backend-renamed-field.json': ['IR602', 'IR607', 'IR607', 'IR607', 'IR607', 'IR607'],
  'backend-says-nothing.json': ['IR675'],
  'call-with-no-returns.json': ['IR674'],
  'wrong-level.json': ['IR103'],
  // Three levels since 0066: an old level name is read as a block, with a warning; a block may not hold itself.
  'old-level-name.json': ['IR177'],
  'block-holds-itself.json': ['IR178'],
  'children-not-said.json': ['IR134'],
  'place-marked-twice.json': ['IR187'],
  // An atom does not say which element it makes once and keeps (0053).
  'atom-names-no-control.json': ['IR714'],
  'misspelled-manifest-key.json': ['IR135'],
  'region-that-is-not-one.json': ['IR228'],
  'default-region-not-listed.json': ['IR229'],
  'spoken-name-without-the-words-shown.json': ['IR235'],
  'slider-mark-off-the-line.json': ['IR236'],
  // A name kept in a build fixed at build time is not a block, so the build would leave the atom out (0089).
  'fixed-at-build-keeps-nothing.json': ['IR180'],
  // A screen step is one there is, a width in rem, and wider than the step before it (0220).
  'screen-step-that-is-not-one.json': ['IR388'],
  'screen-width-in-pixels.json': ['IR389'],
  'screen-steps-out-of-order.json': ['IR390'],
  'state-in-a-composite.json': ['IR303'],
  // A repeated list with no key: an item could not keep its place when the list changes (0053).
  'list-without-a-key.json': ['IR144'],
  'unknown-helper.json': ['IR310'],
  'helper-wrong-value.json': ['IR317'],
  'site-own-helper.json': ['IR318'],
  'helper-step-reads-the-page.json': ['IR322'],
  'helper-reaches-itself.json': ['IR323', 'IR323'],
  'helper-grows-too-large.json': ['IR324'],
  'helper-gives-the-wrong-answer.json': ['IR325'],
  'helper-with-no-dot.json': ['IR326'],
  'helper-with-no-purpose.json': ['IR184'],
  'helper-copied.json': ['IR327'],
  'redeclared-helper.json': ['IR146', 'IR146', 'IR319'],
  'helper-sets-wrong-shape.json': ['IR311'],
  'unknown-formatter.json': ['IR314'],
  // Charts and schedules (0180, 0182).
  'chart-figures-typed-in.json': ['IR242'],
  'chart-series-with-no-name.json': ['IR244'],
  'chart-series-handed-on-with-no-name.json': ['IR244'],
  'schedule-that-only-drags.json': ['IR243'],
  'chart-that-only-pinches.json': ['IR283'],
  'sentence-with-two-numbers.json': ['IR209'],
  'link-to-nowhere.json': ['IR114'],
  // A run of spacers copies an old page's room; the sections look gives it from the brand (#296).
  'spacers-in-a-row.json': ['IR179'],
  'two-pages-one-route.json': ['IR189'],
  'name-no-file-can-have.json': ['IR190'],
  'composition-that-names-code.json': ['IR191'],
  // Read as if it were not there, so no other rule walks it.
  'nested-too-deep.json': ['IR182'],
  'pagination-to-a-script.json': ['IR137'],
  // One word is a number and one is no step of the column scale, so the one rule names both.
  'table-widths-typed-in.json': ['IR176'],
  'grid-column-that-fits.json': ['IR176'],
  'current-page-words-lost.json': ['IR505'],
  // The bare grid of days with its month typed in: the fix leads to the calendar (0086).
  'days-with-no-way-on.json': ['IR181'],
  'days-bound-to-a-month-nothing-sets.json': ['IR181'],
  'asks-for-a-hover-card.json': ['IR120'],
  // Only atoms are coded (0128): a coded block is refused, whatever its code makes.
  'registered-block-rolls-a-button.json': ['IR720'],
  'coded-block.json': ['IR720'],
  'atom-rolls-a-button.json': ['IR706'],
  // An atom's code is read, so markup, looks and names it could hide behind are refused (0128).
  'atom-writes-markup.json': ['IR707'],
  'atom-writes-looks-as-text.json': ['IR718'],
  'atom-names-an-element-at-run-time.json': ['IR707'],
  // A site may not code a second copy of one of the product's atoms (0128).
  'atom-copies-a-button.json': ['IR719'],
  // An atom makes no other atom: what joins atoms is a composition (0128).
  'atom-places-an-atom.json': ['IR721'],
  // Nor is it built on another atom's class (0128).
  'atom-built-on-an-atom.json': ['IR722'],
  // A site's own atom with looks typed in, and a utility without ir: that no stylesheet makes (#295).
  'own-atom-types-looks.json': ['IR716', 'IR717'],
  // alsoMakes is no way round it: only the product's own atoms may list a control (0064).
  'atom-leaves-out-a-button.json': ['IR715'],
  // Nor a way to write a whole card in code, one reason at a time (0137).
  'atom-is-a-card.json': ['IR723', 'IR723', 'IR723'],
  'icon-brand-b-lacks.json': ['IR803'],
  'mark-with-no-filled-symbol.json': ['IR834', 'IR834', 'IR834'],
  'icon-set-with-script.json': ['IR801'],
  'icon-set-wrong-name-and-shape.json': ['IR808', 'IR809'],
  'font-wrong-shape.json': ['IR811'],
  'font-css-injection.json': ['IR811'],
  'font-file-not-stored.json': ['IR812'],
  'font-file-not-a-font.json': ['IR813'],
  'font-same-family.json': ['IR814'],
  'font-weight-missing.json': ['IR815'],
  'font-button-weight-missing.json': ['IR815'],
  // Brand b's own font is then drawn by no brand, so IR830 warns too.
  'font-system-body.json': ['IR816', 'IR830'],
  'font-synthesis-unknown.json': ['IR517'],
  'asset-nothing-uses.json': ['IR830', 'IR831'],
  'path-blank-not-taken.json': ['IR613'],
  // The slice is in the old central file too, so IR625 warns beside the error.
  'state-name-in-two-owners.json': ['IR614', 'IR625'],
  'page-activates-unknown-name.json': ['IR615'],
  'owner-makes-itself-eager.json': ['IR616'],
  'slice-says-start.json': ['IR676'],
  'tiers-names-no-owner.json': ['IR617'],
  'action-sets-other-owners-state.json': ['IR620'],
  'address-field-not-in-the-shape.json': ['IR658'],
  'two-fields-with-one-address-name.json': ['IR659'],
  'page-address-of-a-slice-without-one.json': ['IR660'],
  'password-in-the-address.json': ['IR661'],
  'answer-runs-into-the-address.json': ['IR661'],
  'visitor-value-in-a-plain-slice.json': ['IR670'],
  'visitor-mark-with-no-session.json': ['IR671'],
  'too-much-to-follow.json': ['IR197', 'IR672'],
  'call-with-a-method-also-says-it-reads.json': ['IR673'],
  'call-with-no-path-and-no-api.json': ['IR673'],
  'address-shared-across-tabs.json': ['IR662'],
  'address-no-page-lists.json': ['IR663'],
  // A list its API searches and pages (0088), each with one piece left out.
  'call-asked-with-a-setting-of-the-page.json': ['IR664'],
  'list-with-no-loading-or-failure.json': ['IR665'],
  'paged-list-not-in-the-address.json': ['IR666'],
  'search-that-keeps-the-page.json': ['IR667'],
  // A typed route with a query is no page's route either (IR114). IR668 says what it drops and what to write.
  'page-link-that-drops-the-search.json': ['IR114', 'IR668'],
  'search-field-wired-to-nothing.json': ['IR669'],
  // "@args.planId" in sets is read as a bind, as on a page, so the argument it names must be one the action takes (#137).
  'action-sets-from-a-misspelled-arg.json': ['IR609'],
  'owner-wait-too-short.json': ['IR623'],
  'state-still-in-central-files.json': ['IR625'],
  'name-without-owner-prefix.json': ['IR626'],
  'action-runs-its-own-owner.json': ['IR627'],
  'action-invalidates-unknown-call.json': ['IR622'],
  'call-fresh-out-of-range.json': ['IR623'],
  'call-changes-on-a-write.json': ['IR628'],
  'call-changes-by-unknown-field.json': ['IR628'],
  'call-version-not-in-the-answer.json': ['IR687'],
  'action-version-not-in-the-answer.json': ['IR688'],
  'file-kept-in-state.json': ['IR690'],
  'action-with-no-version.json': ['IR688'],
  'call-changes-with-no-version.json': ['IR689'],
  'owner-code-leaves-its-folder.json': ['IR630'],
  'owner-code-imports-a-file.json': ['IR631'],
  // Once for the file on an absolute path, once for the import whose name is worked out when it runs.
  'owner-code-imports-by-name-at-run.json': ['IR631', 'IR631'],
  'call-header-typed-in.json': ['IR632'],
  'call-to-unknown-api.json': ['IR633'],
  'session-source-unknown.json': ['IR640'],
  'call-sets-the-host-header.json': ['IR655'],
  'site-token-call-writes.json': ['IR656'],
  'secret-named-in-what-a-call-takes.json': ['IR657'],
  'session-token-typed-in.json': ['IR641'],
  'site-token-without-a-secret.json': ['IR642'],
  'provider-not-registered.json': ['IR643'],
  'signed-in-page-without-sign-in-step.json': ['IR645'],
  'signed-in-page-reads-a-public-call.json': ['IR647'],
  'provider-wrong-shape.json': ['IR649'],
  'slice-named-visitor.json': ['IR650'],
  'provider-named-visitor.json': ['IR650'],
  'call-sends-secret-in-address.json': ['IR634'],
  'map-for-unknown-call.json': ['IR635'],
  'map-shape-name-misspelled.json': ['IR100'],
  'state-name-not-plain.json': ['IR612'],
  'page-warms-an-always-owner.json': ['IR618'],
  'page-uses-a-cold-owner.json': ['IR619'],
  'page-over-its-budget.json': ['IR624'],
  'page-budget-out-of-range.json': ['IR623'],
  'image-no-alt-text.json': ['IR821'],
  'image-svg-with-script.json': ['IR820'],
  'image-file-not-stored.json': ['IR818'],
  'image-not-registered.json': ['IR824'],
  'image-wrong-brand.json': ['IR823'],
  'typed-in-gap.json': ['IR125'],
  'typed-in-picture-width.json': ['IR125'],
  'two-sticky-bars.json': ['IR128'],
  'fixed-bar-in-a-box.json': ['IR196'],
  'spotlight-with-no-trap.json': ['IR271'],
  'bare-corner-with-no-fill.json': ['IR188'],
  'drag-only.json': ['IR130'],
  'dialog-width-and-height.json': ['IR136', 'IR136'],
  'done-step-with-no-done-word.json': ['IR136'],
  'step-that-is-not-a-button.json': ['IR183', 'IR183'],
  'slides-that-cannot-be-paused.json': ['IR153'],
  'slides-with-buttons-nobody-can-press.json': ['IR151', 'IR151'],
  'two-arrows.json': ['IR136'],
  'drawer-surface-colour.json': ['IR125'],
  'lightbox-picture-typed-in.json': ['IR826'],
  // An old step name only warns for one release. It still means step 5.
  'old-gap-name.json': ['IR131'],
  // A row with a growing field and spread, and a container with a frame step and the old max.
  'settings-that-fight.json': ['IR136', 'IR136'],
  'split-without-proportions.json': ['IR136'],
  'side-width-without-a-side.json': ['IR136'],
  // Stagger on a node that does not repeat, enterOn with no enter step, and otherwise with no when.
  'motion-without-its-list.json': ['IR136', 'IR136', 'IR136'],
  'space-per-screen-typed-in.json': ['IR125'],
  'ramp-out-of-order.json': ['IR510'],
  // A site's own step placed in the middle of a growing scale is held to the steps on both sides of it.
  // No page uses the new step yet, so IR530 warns beside the error.
  'middle-step-out-of-order.json': ['IR510', 'IR530'],
  // A site's own step that no page, composition or block uses (#152).
  'unused-site-step.json': ['IR530'],
  'look-setting-with-margin.json': ['IR126', 'IR127'],
  'clamped-heading.json': ['IR129'],
  'data-colour-as-words.json': ['IR513'],
  'pressed-tone-over-a-fill.json': ['IR136'],
  'press-wash-too-strong.json': ['IR505', 'IR528', 'IR528', 'IR528'],
  'toggle-hover-unreadable.json': ['IR505', 'IR505', 'IR505', 'IR505'],
  'button-named-by-no-label.json': ['IR118'],
  'two-fields-with-one-field.json': ['IR186'],
  'reason-place-typo.json': ['IR529'],
  'bare-field-with-no-words.json': ['IR136'],
  'code-in-too-many-boxes.json': ['IR136'],
  'small-field-on-a-phone.json': ['IR535'],
  'required-mark-typo.json': ['IR532'],
  'row-height-between-steps.json': ['IR548'],
  'site-hsl-as-hex.json': ['IR531'],
  'resting-toggle-fill-unreadable.json': ['IR505', 'IR505', 'IR505', 'IR545'],
  // The dark fill is under the toned button on the atoms page, and the recipe whose button takes a tone from a value (#350).
  'toned-button-on-a-dark-fill.json': ['IR528', 'IR528'],
  'link-without-underline.json': ['IR132'],
  'icon-only-link-without-icon.json': ['IR136'],
  'outside-link-loud-and-coloured.json': ['IR136'],
  'outside-link-toned-button.json': ['IR136'],
  'link-with-no-line-in-a-sentence.json': ['IR197'],
  'heading-with-no-words.json': ['IR198'],
  'row-push-and-spread.json': ['IR136'],
  // One for each surface words are read on in brand A (#369).
  'link-line-too-faint.json': Array(9).fill('IR505'),
  // No mark and a fill too close to the panel: nothing shows the current page (0114).
  'dark-side-with-no-current-mark.json': ['IR505', 'IR505'],
  // On the panel and on a card in it, on the light and on the dark side.
  'side-links-too-faint.json': ['IR505', 'IR505', 'IR505', 'IR505'],
  // A new window with no words to say so, and a link with no line and no heavier weight (0048).
  'new-window-without-words.json': ['IR136'],
  'opens-on-a-block-that-is-no-link.json': ['IR139'],
  // A tag with no edge and no fill, and an icon tone on a filled button (0048).
  'tag-with-no-edge-or-fill.json': ['IR136', 'IR136'],
  // A rich text link opens a new window and no words say so (#352).
  'new-window-link-in-rich-text.json': ['IR224'],
  'struck-words-unsaid.json': ['IR330'],
  'disabled-without-reason.json': ['IR215'],
  // A select's list is the browser's, and a chosen list is read only where several may be chosen.
  'option-look-the-browser-cannot-show.json': ['IR162'],
  'chosen-without-multiple.json': ['IR163'],
  // A plain tag raises no remove: the removable-tag recipe does (#268).
  'plain-tag-told-to-remove.json': ['IR109'],
  'compact-too-small.json': ['IR512'],
  'line-height-in-pixels.json': ['IR516'],
  // A shadow and a halo typed in as values of their own, where each takes a step of a scale (0129).
  'shadow-typed-into-a-brand.json': ['IR536', 'IR536'],
  // Settings every brand must set are held to their kind too.
  'word-as-a-card-shadow.json': ['IR536', 'IR536'],
  // The tap size, and the regular control height that reads it, are both under 24px.
  'tap-size-too-small.json': ['IR512', 'IR512', 'IR512', 'IR512', 'IR512', 'IR512'],
  'button-too-short.json': ['IR512'],
  // Per-use tap steps (0029): a step under 24px, a step a brand leaves out (said once as a brand setting, once as a step), a step not on the scale.
  'tap-step-too-small.json': ['IR512'],
  // A brand made for one part: a near copy of brand a, put round a badge with brand-section (0059).
  'brand-per-part.json': ['IR240'],
  'tree-chosen-row-with-no-mark.json': ['IR560'],
  'brand-per-part-by-value.json': ['IR241'],
  'shadow-step-not-set.json': ['IR501', 'IR501'],
  'tap-step-not-on-scale.json': ['IR105'],
  // One use sets both density and tap, which both set the least height of the control (0038).
  'tap-and-density-on-one-use.json': ['IR136'],
  // A pressed state never rests on colour alone (#368).
  'pressed-mark-none-with-a-wash.json': ['IR136'],
  'filled-mark-without-an-icon.json': ['IR136'],
  'filled-mark-with-no-filled-symbol.json': ['IR803', 'IR803', 'IR803'],
  'filled-symbol-drawn-the-same.json': ['IR833'],
  // Only a framed card may be skipped while off screen (#368).
  'bare-card-skipped-off-screen.json': ['IR157'],
  'stack-skipped-off-screen.json': ['IR157'],
  // Buttons held together are the buttons of one item, two or more, and nothing else that saves (0093).
  'held-together-one-button.json': ['IR158'],
  'held-together-round-a-list.json': ['IR158'],
  'held-together-with-a-checkbox.json': ['IR158'],
  // A badge of one letter needs words that say what it means (#368).
  'letter-badge-with-no-name.json': ['IR225'],
  // A control a block draws itself takes its tap step from a setting named for it (#163): a size there, or a step not on the
  // scale, is refused like any tap step, and a tag's tap needs the remove button it sizes.
  // The tag takes no tap at all now (#268), so its tap is IR105 beside the navbar's.
  'close-tap-not-a-step.json': ['IR105', 'IR105', 'IR125'],
  // A card hands a setting of another scale to its close button's tap, and another to a block it is not made from.
  // The old card also builds a button and a text in its code, which no atom may (0128).
  'still-writes-passes.json': ['IR142', 'IR721', 'IR721'],
  'body-text-too-small.json': ['IR512'],
  'words-in-px.json': ['IR549'],
  'chosen-in-disabled.json': ['IR199'],
  'picture-from-another-host.json': ['IR827'],
  'picture-typed-in.json': ['IR826'],
  'frame-host-with-a-wildcard.json': ['IR295'],
  // Print (0032): a light print ink fails on white paper, once for words and once for edges; a print size and margin under
  // their floors; and a use and a card that say what the product does not know about print.
  'print-ink-unreadable.json': ['IR522', 'IR522', 'IR522', 'IR522'],
  'print-too-small.json': ['IR523', 'IR523'],
  // A toast that goes before a slow reader can read it (#226).
  'toast-too-quick.json': ['IR524'],
  // A focus ring too thin and too soft to be seen (0184).
  'focus-ring-too-faint.json': ['IR558', 'IR559', 'IR559'],
  // A typo in a hold-page setting would hold the page without anyone choosing it (#280).
  'hold-page-unknown-word.json': ['IR525'],
  'print-not-a-choice.json': ['IR140', 'IR140'],
  'screens-not-a-size.json': ['IR185'],
  'place-not-on-the-list.json': ['IR105'],
  // Several parts on one page (0051): a part boundary inside a form, and a hint pointing at its field across the part's edge.
  'part-splits-a-form.json': ['IR141', 'IR141'],
  // Two parts of one composition carry one handle (0053).
  'handle-used-twice.json': ['IR143'],
  'empty-list-of-steps.json': ['IR160'],
  'press-that-waits.json': ['IR161'],
  // The field and its label both still point at the handle's old name.
  'points-at-a-missing-handle.json': ['IR304', 'IR304'],
  // A handle setting with a misspelled handle reaches nothing (0053).
  'handle-setting-reaches-nothing.json': ['IR305'],
  // A setting of the composition and a handle setting reach the tap step of one select.
  'handle-and-setting-reach-one-part.json': ['IR306'],
  // The owner locks a setting the part does not take.
  'lock-names-nothing.json': ['IR307'],
  // A use sets a setting the owner locked, and is told the owner's reason.
  'sets-a-locked-setting.json': ['IR308'],
  // Behaviours (0053): a card with no purpose, a motion setting no brand sets, no criterion and no web code.
  'unsound-behaviour-card.json': ['IR150', 'IR150', 'IR150', 'IR150'],
  // A behaviour from another library's name, and disclose on a card where it needs a button.
  'unknown-behaviour.json': ['IR151', 'IR151'],
  'two-behaviours-one-key.json': ['IR152', 'IR152', 'IR152'],
  'trap-with-no-way-out.json': ['IR153'],
  'behaviour-on-a-remade-control.json': ['IR154'],
  // A value disclose does not read, and an event nothing in the composition raises.
  'behaviour-value-no-one-reads.json': ['IR155', 'IR155'],
  'tabs-without-a-panel-each.json': ['IR156'],
  // What a composition owns itself, and the overlay stack (0053, answer 4).
  'value-passed-and-local.json': ['IR145'],
  'raise-unlisted-event.json': ['IR146'],
  // No handle to register by, and an open the stack owns.
  'overlay-not-on-the-stack.json': ['IR147', 'IR147'],
  'second-overlay-not-stacking.json': ['IR148'],
  'shortcut-of-one-letter.json': ['IR159'],
  'overlay-with-no-name.json': ['IR149'],
  // Set and read, never declared.
  'local-not-declared.json': ['IR309', 'IR309'],
  // Declared with type and initial, as state is: refused, not a crash.
  'local-in-the-wrong-form.json': ['IR350'],
  // One of two settings, and a fold within a container (0055).
  // What the check says and the page draws agree.
  'distinct-from-not-a-list.json': ['IR404'],
  'local-start-is-a-bind.json': ['IR358'],
  'equals-another-kind.json': ['IR360'],
  'list-edit-with-no-key.json': ['IR362'],
  'edit-before-with-no-call.json': ['IR363'],
  'settings-handed-on-too-far.json': ['IR359'],
  'arrows-pass-the-buttons-by.json': ['IR361'],
  'announce-with-nothing-to-say.json': ['IR170'],
  'mark-current-twice.json': ['IR171'],
  'fold-with-no-container.json': ['IR172'],
  'icon-with-no-name-or-tone.json': ['IR173'],
  // A variant that sets a hex colour where a step is expected (0063).
  'variant-with-a-raw-colour.json': ['IR175'],
  'icon-button-with-no-symbol.json': ['IR222'],
  // A picture is a link only inside an outside-link, which a label or the picture's alt text names (#268, 0068).
  'link-with-no-name.json': ['IR223'],
  'table-with-no-headers.json': ['IR247'],
  'table-groups-that-do-not-fit.json': ['IR248'],
  'table-windowed-with-levels.json': ['IR373'],
  'short-links-that-overlap.json': ['IR374'],
  'two-pictures-in-one-link.json': ['IR219'],
  'image-told-to-link.json': ['IR105', 'IR105', 'IR105'],
  // Outlets that pick the page's blocks for one item (0057).
  'pick-outside-a-list.json': ['IR351'],
  'panel-with-no-key.json': ['IR352'],
};

function runCli(...args: string[]): { exitCode: number; stdout: string } {
  const result = Bun.spawnSync(['bun', CLI, ...args], { cwd: ROOT });
  return { exitCode: result.exitCode, stdout: result.stdout.toString() };
}

describe('mistake files', () => {
  test('every mistake file has an expectation here', () => {
    const files = readdirSync(MISTAKES).filter(name => name.endsWith('.json'));
    expect(files.sort()).toEqual(Object.keys(EXPECTED).sort());
  });

  for (const [file, expected] of Object.entries(EXPECTED)) {
    test(`${file} is refused with ${expected.join(', ')}`, () => {
      const overlay = readOverlay(join(MISTAKES, file));
      expect(overlay.story).toBeString();
      const problems = check(applyOverlay(SAMPLE, overlay, `examples/mistakes/${file}`));
      expect(codes(problems)).toEqual([...expected]);
      // A mistake that only warns (IR815, IR816) does not refuse the change, but it is still reported.
      expect(summarize(problems).passed).toBe(problems.some(problem => problem.severity === 'warning') && problems.every(problem => problem.severity === 'warning'));
      for (const problem of problems) expect(problem.fix).toBeString();
    });
  }

  test('the recomposed pricing page is told to use pricing-table', () => {
    const problems = check(applyOverlay(SAMPLE, readOverlay(join(MISTAKES, 'recomposed-pricing.json')), 'mistake'));
    expect(problems[0]?.fix).toContain('Use "pricing-table" here.');
  });

  test('the link to nowhere is told which route is closest', () => {
    const problems = check(applyOverlay(SAMPLE, readOverlay(join(MISTAKES, 'link-to-nowhere.json')), 'mistake'));
    expect(problems[0]?.message).toBe('"welcome-page" gives "link" the route "/pricing" as "to", but no page has that route.');
    expect(problems[0]?.fix).toContain('"/demo/pricing"');
  });

  test('applying an overlay does not change the sample', () => {
    applyOverlay(SAMPLE, readOverlay(join(MISTAKES, 'unreadable-brand.json')), 'mistake');
    expect(check(SAMPLE)).toEqual([]);
  });

  test('a null value in an overlay removes the item', () => {
    const problems = check(applyOverlay(SAMPLE, { words: { es: { 'signup.submit': null } } }, 'mistake'));
    expect(codes(problems)).toEqual(['IR210']);
  });
});

describe('the command', () => {
  test('exits 0 and prints a summary for the sample', () => {
    const { exitCode, stdout } = runCli('definition');
    expect(exitCode).toBe(0);
    expect(stdout.trim()).toBe('Check passed: 0 errors, 0 warnings.');
  });

  test('exits 1 with --with, groups by area, and shows the code, where and fix', () => {
    const { exitCode, stdout } = runCli('definition', '--with', 'examples/mistakes/hand-rolled-button.json');
    expect(exitCode).toBe(1);
    expect(stdout).toContain('Shared list and structure');
    expect(stdout).toContain('IR101  error  "welcome-page" uses a block called "primary-button", which is not in the shared list.');
    expect(stdout).toContain('where: examples/mistakes/hand-rolled-button.json: composition[0].slots.main[1]');
    expect(stdout).toContain('fix:   Use a block that already exists. The closest are "button" (Starts an action when pressed)');
    // Only the first sentence of each purpose: the rest is how to use it, which find shows.
    expect(stdout).not.toContain('A search button with a key hint');
    expect(stdout.trim().endsWith('Check failed: 1 error, 0 warnings. The definition is refused until the errors are fixed.')).toBe(true);
  });

  test('--json prints problems and a summary', () => {
    const { exitCode, stdout } = runCli('definition', '--json', '--with', 'examples/mistakes/wrong-level.json');
    const parsed = JSON.parse(stdout) as { problems: { code: string }[]; summary: { errors: number; passed: boolean } };
    expect(exitCode).toBe(1);
    expect(parsed.problems.map(problem => problem.code)).toEqual(['IR103']);
    expect(parsed.summary.errors).toBe(1);
    expect(parsed.summary.passed).toBe(false);
  });
});
