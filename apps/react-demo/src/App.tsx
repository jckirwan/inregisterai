import { useState } from 'react';
import type { BrandId, LanguageId } from '../../../generated/contract/names.ts';
import { PageView } from './PageView.tsx';
import { SwitchBar } from './SwitchBar.tsx';
import { navigate, useRoute } from './useRoute.ts';

export const App = () => {
  // Which page to show comes from the address. The links that change it are drawn by the system, inside the page.
  const route = useRoute();
  const [brand, setBrand] = useState<BrandId>('a');
  const [language, setLanguage] = useState<LanguageId>('en');

  return (
    <>
      {/* First in the page, so on a phone it sits above the page instead of over it. */}
      <SwitchBar brand={brand} language={language} onBrand={setBrand} onLanguage={setLanguage} />
      {/* Brand is one setting on a wrapper. Nothing else changes when it does. */}
      <div data-brand={brand}>
        <PageView route={route} language={language} onNavigate={navigate} />
      </div>
    </>
  );
};

App.displayName = 'App';
