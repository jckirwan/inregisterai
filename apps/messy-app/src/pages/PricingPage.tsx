import { useEffect, useState } from 'react';
import { PricingCards } from '../components/PricingCards';
import { PricingCardsV2 } from '../components/PricingCardsV2';

interface Plan {
  id: string;
  name: string;
  price: number;
  features: string[];
}

const NEW_DESIGN = window.location.search.includes('v2');

export function PricingPage() {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [yearly, setYearly] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/api/v2/pricing/plans')
      .then((res) => res.json())
      .then((data) => setPlans(data))
      .catch(() => setError('Could not load plans. Please try again.'));
  }, []);

  return (
    <div className="pricing-page">
      <h1 style={{ fontSize: 34, color: '#1f2937', marginBottom: 4 }}>Simple pricing for every team</h1>
      <p style={{ color: '#6b7280' }}>Start free. Change or cancel at any time.</p>

      <div className="billing-toggle">
        <div
          className={yearly ? 'toggle-option' : 'toggle-option toggle-option--on'}
          onClick={() => setYearly(false)}
        >
          Monthly
        </div>
        <div
          className={yearly ? 'toggle-option toggle-option--on' : 'toggle-option'}
          onClick={() => setYearly(true)}
        >
          Yearly
        </div>
      </div>

      {error && <p style={{ color: 'red' }}>{error}</p>}

      {NEW_DESIGN ? (
        <PricingCardsV2 plans={plans} selected={selected} onSelect={setSelected} yearly={yearly} />
      ) : (
        <PricingCards plans={plans} selected={selected} onSelect={setSelected} />
      )}

      <p className="pricing-note">Prices are in US dollars and do not include tax.</p>
    </div>
  );
}
