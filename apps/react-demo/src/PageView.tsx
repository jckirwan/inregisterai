import { clickedRoute, documentTitle, drawPage, findPage, isRightToLeft, pageFingerprint, pageHeading } from '@inregister/web';
import type { DrawnPage } from '@inregister/web';
import { useEffect, useRef } from 'react';
import type { MouseEvent } from 'react';
import type { LanguageId } from '../../../generated/contract/names.ts';
import { runAction } from './actions.ts';
import { useLiveDefinition } from './live.ts';
import { contractApi, useAppDispatch, useAppSelector } from './store.ts';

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
 * React keeps doing what it does: the data comes from RTK Query hooks, actions go to Redux, and shared state is read from Redux.
 * The page itself is drawn by the shared renderer into the element below.
 */
export const PageView = ({ route, language, onNavigate }: PageViewProps) => {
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
  const shared = useAppSelector(state => state.shared);

  const wanted = findPage(definition, { route })?.data ?? {};
  const calls = new Set(Object.values(wanted).map(item => item.call));
  const plans = contractApi.usePlansListQuery(undefined, { skip: !calls.has('plans.list') }).data;
  const team = contractApi.useTeamListQuery(undefined, { skip: !calls.has('team.list') }).data;

  // The page as drawn. New shared state goes to it, and only the places that read what changed are touched.
  const drawn = useRef<DrawnPage | undefined>(undefined);
  const latest = useRef(shared);
  latest.current = shared;

  // A new page, language or data draws the page from the top. What a person has typed is kept.
  useEffect(() => {
    const element = target.current;
    if (element === null) return;
    const definition = latestDefinition.current;
    const answers: Readonly<Record<string, unknown>> = { 'plans.list': plans, 'team.list': team };
    const needs = findPage(definition, { route })?.data ?? {};
    const data = Object.fromEntries(Object.entries(needs).map(([name, item]) => [name, answers[item.call]]));
    // Wait until every answer the page asks for has arrived.
    if (Object.values(data).some(value => value === undefined)) return;
    drawn.current = drawPage(element, { definition, route, language, data, state: latest.current, onAction: request => runAction(dispatch, request) });
    // This app owns the document, so the document says what the page says: its language and direction (WCAG 3.1.1)
    // and a title of its own (WCAG 2.4.2). The renderer only sets lang on the page's own box, because a page may be
    // drawn into part of someone else's document.
    document.documentElement.lang = language;
    document.documentElement.dir = isRightToLeft(definition, language) ? 'rtl' : 'ltr';
    const retitle = (): void => {
      document.title = route === '/' ? HOME_TITLE : documentTitle(pageHeading(element), SITE);
    };
    retitle();
    // A block draws its heading a moment after it arrives, so the title is read again once they have drawn.
    queueMicrotask(retitle);
    // `fingerprint` stands for the parts of the definition that matter here.
  }, [fingerprint, route, language, plans, team, dispatch]);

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
