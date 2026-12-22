import { clickedRoute, documentTitle, drawPage, findPage, inputOf, isRightToLeft, pageFingerprint, pageHeading } from '@inregister/web';
import type { CallStatus, DrawnPage, QuerySnapshot } from '@inregister/web';
import { ContractProvider, useQueries } from '@inregister/web/react';
import { useEffect, useRef, useSyncExternalStore } from 'react';
import type { MouseEvent } from 'react';
import type { LanguageId } from '../../../generated/contract/names.ts';
import { runAction } from './actions.ts';
import { useLiveDefinition } from './live.ts';
import { layer } from './contract.ts';
import { useAppDispatch } from './store.ts';

const SITE = 'InRegisterAi';
/** The landing page keeps its own long title, the one in index.html. */
const HOME_TITLE = 'InRegisterAi: Assertive Interfaces for Agentic Frontends';

export interface PageViewProps {
  /** The route of a page in the definition, such as `/demo/pricing`. */
  readonly route: string;
  readonly language: LanguageId;
  /** Called when a link to another page of the site is pressed. */
  readonly onNavigate: (route: string) => void;
}

/**
 * Draws one page from the definition inside a React tree.
 *
 * React keeps doing what it does: the data is read from the one shared cache with hooks, actions go to the contract layer, and shared state is read from it.
 * The page itself is drawn by the shared renderer into the element below.
 */
export const PageView = (props: PageViewProps) => (
  <ContractProvider layer={layer}>
    <Page {...props} />
  </ContractProvider>
);

const Page = ({ route, language, onNavigate }: PageViewProps) => {
  const target = useRef<HTMLDivElement>(null);
  const dispatch = useAppDispatch();
  // The definition can change while the page is open, when the site follows a registry.
  const definition = useLiveDefinition();
  // The page is drawn again only when something it uses changed: its own card, the cards it reaches, its words and content,
  // the brand list. A change to another page or to words it does not use leaves it as it is, with what a person did on it.
  const fingerprint = pageFingerprint(definition, { route, language });
  const latestDefinition = useRef(definition);
  latestDefinition.current = definition;
  // The page follows shared state: the renderer hands it to the page's `state.` binds, and only the page reads it.
  const shared = useSyncExternalStore(layer.state.subscribe, layer.state.get);

  // The page's data, each from a call, read from the one shared cache. A call an action makes out of date is fetched again.
  // What a call is asked with may follow shared state (0088). One whose values are not there yet is not asked.
  const wanted = Object.entries(findPage(definition, { route })?.data ?? {}).flatMap(([name, item]) => {
    const asked = inputOf(item.input, shared);
    return asked === undefined ? [] : [[name, { call: item.call, ...(asked.input === undefined ? {} : { input: asked.input }) }] as const];
  });
  const answers = useQueries(wanted.map(([, item]) => item));

  // What the page has of its data now, and where each call is. It changes when an answer arrives or a call fails, not each
  // time a fetch starts or stops.
  const loaded = loadedFrom(wanted.map(([name]) => name), answers);
  const arrived = wanted.map(([name], index) => `${name}:${loaded.status[name] ?? ''}:${answers[index]?.at ?? 0}`).join(',');
  const latestLoaded = useRef(loaded);
  latestLoaded.current = loaded;

  // The page as drawn. New shared state goes to it, and only the places that read what changed are touched.
  const drawn = useRef<DrawnPage | undefined>(undefined);

  // A new page is drawn at once: it does not wait for its calls. The same page drawn again, in a new language or from a new
  // definition, is brought up to date in place, so what a person typed and where focus is stay.
  useEffect(() => {
    const element = target.current;
    if (element === null) return;
    const definition = latestDefinition.current;
    const { data, status } = latestLoaded.current;
    // Entering the page is an effect, so the owners it lists activate here. Drawing only reads.
    const page = findPage(definition, { route });
    if (page !== undefined) layer.enter(page.name);
    drawn.current = layer.whileDrawing(() => drawPage(element, { definition, route, language, data, status, state: layer.state.get(), onAction: request => runAction(dispatch, request) }));
    // This app owns the document, so the document says what the page says: its language and direction (WCAG 3.1.1)
    // and a title of its own (WCAG 2.4.2). The renderer only sets lang on the page's own box, because a page may be
    // drawn into part of someone else's document.
    document.documentElement.lang = language;
    document.documentElement.dir = isRightToLeft(definition, language) ? 'rtl' : 'ltr';
    const retitle = (): void => {
      const title = route === '/' ? HOME_TITLE : documentTitle(pageHeading(element), SITE);
      // Setting the same title again still swaps the title's text node, so it is set only when it changes.
      if (document.title !== title) document.title = title;
    };
    retitle();
    // A block draws its heading a moment after it arrives, so the title is read again once they have drawn.
    queueMicrotask(retitle);
    // `fingerprint` stands for the parts of the definition that matter here.
  }, [fingerprint, route, language, dispatch]);

  // An answer that arrives, or a call that fails, reaches only the parts of the page that read it (#147).
  useEffect(() => {
    drawn.current?.loaded(latestLoaded.current.data, latestLoaded.current.status);
  }, [arrived]);

  // New shared state does not draw the page again. It is handed to the drawn page, which updates in place.
  useEffect(() => {
    drawn.current?.update(shared);
  }, [shared]);

  // The links are real links drawn by the renderer. A plain press on one that leads to a page of this site changes the route here.
  const followLink = (event: MouseEvent<HTMLDivElement>): void => {
    const to = clickedRoute(definition, event.nativeEvent);
    if (to === undefined) return;
    event.preventDefault();
    onNavigate(to);
  };

  // The handler only catches clicks that bubble up from links inside. The element itself is not a control.
  return <div ref={target} onClick={followLink} />;
};

PageView.displayName = 'PageView';

/**
 * The page's data by its names, and where each call is: `ready` once an answer is there (an older answer is still shown
 * while a newer fetch is on its way), `error` when the call failed with nothing to show, and `pending` until then.
 */
function loadedFrom(names: readonly string[], answers: readonly QuerySnapshot[]): { data: Record<string, unknown>; status: Record<string, CallStatus> } {
  const data: Record<string, unknown> = {};
  const status: Record<string, CallStatus> = {};
  names.forEach((name, index) => {
    const answer = answers[index];
    if (answer?.value !== undefined) data[name] = answer.value;
    status[name] = answer?.value !== undefined ? 'ready' : answer?.status === 'failed' ? 'error' : 'pending';
  });
  return { data, status };
}
