import { useState } from 'react';
import { Header } from './components/Header';
import { BillingBanner } from './components/BillingBanner';
import { PricingPage } from './pages/PricingPage';
import { TeamPage } from './pages/TeamPage';
import { SignupPage } from './pages/SignupPage';
import { SettingsPage } from './pages/SettingsPage';
import './styles/app.css';
import './styles/pricing.css';

type Screen = 'pricing' | 'team' | 'signup' | 'settings';

export function App() {
  const [screen, setScreen] = useState<Screen>('pricing');

  return (
    <div className="app" style={{ background: '#f5f6fa', minHeight: '100vh' }}>
      <Header current={screen} onNavigate={(next) => setScreen(next as Screen)} />
      <BillingBanner daysLeft={9} />
      <main className="app-main">
        {screen === 'pricing' && <PricingPage />}
        {screen === 'team' && <TeamPage />}
        {screen === 'signup' && <SignupPage />}
        {screen === 'settings' && <SettingsPage />}
      </main>
      <footer style={{ color: '#888', fontSize: 12, padding: '24px 0', textAlign: 'center' }}>
        Made with care by the Plansy team. All rights reserved.
      </footer>
    </div>
  );
}
