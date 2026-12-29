import { clickedRoute, documentTitle, drawPage, findPage, isRightToLeft, pageFingerprint, pageHeading } from '@inregister/web';
import type { DrawnPage } from '@inregister/web';
import { ContractProvider, usePageData } from '@inregister/web/react';
import { useEffect, useRef } from 'react';
import type { MouseEvent } from 'react';
import type { LanguageId } from '../../../generated/contract/names.ts';
import { runAction } from './actions.ts';
import { useLiveDefinition } from './live.ts';
import { layer } from './contract.ts';
import { useAppDispatch } from './store.ts';

export const SITE = 'InRegisterAi';
/** The landing page keeps its own long title, the one in index.html. */
export const HOME_TITLE = 'InRegisterAi: Assertive Interfaces for Agentic Frontends';

export interface PageViewProps {
  /** The route of a page in the definition, such as `/demo/pricing`. */
  readonly route: string;
  readonly language: LanguageId;
  /** Called when a link to another page of the site is pressed. */
  readonly onNavigate: (route: string) => void;
  /** The page's HTML, given only by the build. In the browser it is on the page already, and is left as it is. */
  readonly built?: string | undefined;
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

const Page = ({ route, language, onNavigate, built = '' }: PageViewProps) => {
  const holder = useRef<HTMLDivElement>(null);
  /** What the page is drawn into: the element the build drew, when it is this page, or else the holder. It stays the same one. */
  const target = useRef<HTMLElement>(null);
  const dispatch = useAppDispatch();
  // The definition can change while the page is open, when the site follows a registry.
  const definition = useLiveDefinition();
  // The page is drawn again only when something it uses changed: its own card, the cards it reaches, its words and content,
  // the brand list. A change to another page or to words it does not use leaves it as it is, with what a person did on it.
  const fingerprint = pageFingerprint(definition, { route, language });
  const latestDefinition = useRef(definition);
  latestDefinition.current = definition;
  // The page's data, each from a call, followed as `ir-page` follows it: asked again when the shared state its input reads
  // changes, and kept on screen until the newest answer is in (0088). The state comes with it, for the page's `state.` binds.
  const loaded = usePageData(findPage(definition, { route }));
  const latestLoaded = useRef(loaded);
  latestLoaded.current = loaded;

  // The page as drawn. New shared state goes to it, and only the places that read what changed are touched.
  const drawn = useRef<DrawnPage | undefined>(undefined);

  // A new page is drawn at once: it does not wait for its calls. The same page drawn again, in a new language or from a new
  // definition, is brought up to date in place, so what a person typed and where focus is stay.
  useEffect(() => {
    if (holder.current === null) return;
    const definition = latestDefinition.current;
    const { data, status } = latestLoaded.current;
    // Entering the page is an effect, so the owners it lists activate here. Drawing only reads.
    const page = findPage(definition, { route });
    if (page !== undefined) layer.enter(page.name);
    const first = holder.current.firstElementChild;
    const element = (target.current ??= first instanceof HTMLElement && page !== undefined && first.dataset['irPage'] === page.name ? first : holder.current);
    // Over the page the build drew, `inSteps` has the atoms wake a few at a time, and the page is drawn once they have (0147).
    drawn.current = layer.whileDrawing(() => drawPage(element, { definition, route, language, data, status, state: layer.state.get(), inSteps: true, onAction: request => runAction(dispatch, request) }));
    // This app owns the document, so the document says what the page says: its language and direction (WCAG 3.1.1)
    // and a title of its own (WCAG 2.4.2). The renderer only sets lang on the page's own box, because a page may be
    // drawn into part of someone else's document.
    // Each is written only when it changes: the same `lang` written again has the browser style every element again (#441).
    const { documentElement: root } = document;
    const dir = isRightToLeft(definition, language) ? 'rtl' : 'ltr';
    if (root.lang !== language) root.lang = language;
    if (root.dir !== dir) root.dir = dir;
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

  // An answer, a failure or new shared state does not draw the page again. It reaches only the parts that read it (#147).
  useEffect(() => {
    drawn.current?.loaded(loaded.data, loaded.status, loaded.state);
  }, [loaded]);

  // The links are real links drawn by the renderer. A plain press on one that leads to a page of this site changes the route here.
  const followLink = (event: MouseEvent<HTMLDivElement>): void => {
    const to = clickedRoute(definition, event.nativeEvent);
    if (to === undefined) return;
    event.preventDefault();
    onNavigate(to);
  };

  // The handler only catches clicks that bubble up from links inside. The element itself is not a control.
  // What is inside is not React's. The build's HTML is there before React is, and React keeps it.
  return <div ref={holder} onClick={followLink} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: built }} />;
};

PageView.displayName = 'PageView';
