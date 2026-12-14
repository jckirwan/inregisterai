/** What `page-scenario.ts` must see, in the real browser and in the fake DOM alike. Kept apart so a test can read it without a DOM. */
export const PAGE_EXPECTED: Readonly<Record<string, unknown>> = {
  // Drawn at once: the parts that need no call, and one busy part for each call still on its way. A part that reads a
  // call's data is not drawn yet, so there is no count with nothing in it.
  firstPaint: { always: true, busy: ['Loading people', 'Loading notes'], people: [], counts: [], failed: false },
  busyIsStatus: true,
  // The composed breadcrumb (0055): a list, the last link marked by mark-current, one symbol between two links.
  // The composed pagination (#174): mark-current marks the place, previous and next carry the brand's symbols.
  pagination: { current: '-,page,-,-', chevrons: 'back,-,-,next' },
  // The composed segmented (#174): pick-one makes the row a named radio group of real radios.
  segmented: { label: 'Billing', radios: 2 },
  breadcrumb: { list: true, current: '-,-,page', separators: '1,1,0' },
  // The composed navbar folds within its own width by CSS; the button says whether the links are open, and opens them.
  navbarClosed: { fold: '2xl', open: false, expanded: 'false', controls: true },
  navbarOpened: { fold: '2xl', open: true, expanded: 'true', controls: true },
  // The page's root names the calls still on their way, so a tool can wait for the page to fill in.
  waitingFirst: 'people notes',
  waitingAfter: '',
  // The failing call ends its own busy part and shows its message. The slow one is still busy, on its own.
  afterFailure: { busy: ['Loading people'], people: [], counts: [], failed: true },
  // The slow call answers: its part fills in. Nothing else was drawn again, and focus stayed where it was.
  afterAnswer: { busy: [], people: ['Ada', 'Grace'], counts: ['2'], failed: true },
  sameAlways: true,
  focusKept: true,
  // A button in the list opens the dialog through "view.open", whose sets reads "@args.id".
  dialogTitle: 'grace',
  dialogOpen: true,
  storedItem: 'grace',
  // The accordion, a composition (#174): every section shares one native group, made from its handle, so one is open at a time.
  accordionJoins: true,
  accordionOpensOne: 'b',
  // The composed tabs inside a dialog that resets them: chosen third, closed, opened again on the first (#142, #174).
  dialogTabsFirst: 'false,false,true|true|true,false,false',
  // The composed tabs (#174): Right chooses the next tab at once, focus follows, its panel alone shows, and change says so.
  tabs: { name: 'Plan', chosen: 'false,true,false', focus: 1, panels: '-b-', heard: [{ selected: 2, key: 'b' }], numbered: true },
  // The composed sortable list (#174): the first item moved down, focus kept on its button, the ends inert, the place said.
  sortable: { items: 'b,a,c', inert: '-dudu-', focus: 'Move down a', spoken: 'Position 2 of 3', moved: [{ key: 'a', from: 1, to: 2, order: ['b', 'a', 'c'] }] },
};
