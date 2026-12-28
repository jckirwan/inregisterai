import { useState } from 'react';
import type { BrandId, LanguageId } from '../../../generated/contract/names.ts';
import { PageView } from './PageView.tsx';
import { useHeldScheme } from './scheme.ts';
import type { Scheme } from './scheme.ts';
import { SwitchBar } from './SwitchBar.tsx';
import { navigate, useRoute } from './useRoute.ts';

export interface AppProps {
  /** Given by the build, which draws the page with no browser: the route, and the page's own HTML. */
  readonly built?: { readonly route: string; readonly html: string };
}

export const App = ({ built }: AppProps) => {
  // Which page to show comes from the address. The links that change it are drawn by the system, inside the page.
  const route = useRoute(built?.route);
  const [brand, setBrand] = useState<BrandId>('a');
  const [language, setLanguage] = useState<LanguageId>('en');
  const [scheme, setScheme] = useState<Scheme>('auto');
  useHeldScheme(scheme);

  return (
    <>
      {/* First in the page, so on a phone it sits above the page instead of over it. */}
      <SwitchBar brand={brand} language={language} scheme={scheme} onBrand={setBrand} onLanguage={setLanguage} onScheme={setScheme} />
      {/* Brand is one setting on a wrapper. Nothing else changes when it does. */}
      <div data-brand={brand}>
        <PageView route={route} language={language} onNavigate={navigate} built={built?.html} />
      </div>
    </>
  );
};

App.displayName = 'App';
