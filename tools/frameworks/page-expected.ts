/** What `page-scenario.ts` must see, in the real browser and in the fake DOM alike. Kept apart so a test can read it without a DOM. */
export const PAGE_EXPECTED: Readonly<Record<string, unknown>> = {
  // Drawn at once: the parts that need no call, and one busy part for each call still on its way. A part that reads a
  // call's data is not drawn yet, so there is no count with nothing in it.
  firstPaint: { always: true, busy: ['Loading people', 'Loading notes'], people: [], counts: [], failed: false },
  busyIsStatus: true,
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
};
