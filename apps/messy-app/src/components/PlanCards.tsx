import { useEffect, useState } from 'react';
import axios from 'axios';

interface Plan {
  id: string;
  title: string;
  monthly: number;
  perks: string[];
}

interface PlanCardsProps {
  selected: string | null;
  onSelect: (id: string) => void;
}

// Same idea as PricingCards, made for the settings screen. It loads its own plans.
export function PlanCards({ selected, onSelect }: PlanCardsProps) {
  const [plans, setPlans] = useState<Plan[]>([]);

  useEffect(() => {
    axios.get('/api/v2/pricing/plans').then((res) => {
      setPlans(res.data.plans.map((p: any) => ({ id: p.id, title: p.title, monthly: p.monthly_price, perks: p.perks })));
    });
  }, []);

  if (plans.length === 0) {
    return <p className="plans-empty">No plans to show.</p>;
  }

  return (
    <div className="plans-grid">
      {plans.map((plan) => (
        <div key={plan.id} className={selected === plan.id ? 'plan-card plan-card--selected' : 'plan-card'}>
          <h4 className="plan-card-title">{plan.title}</h4>
          <div className="plan-card-price">
            <span className="plan-card-amount">${plan.monthly}</span>
            <span className="plan-card-period">/ month</span>
          </div>
          <ul className="plan-card-features">
            {plan.perks.map((feature) => (
              <li key={feature}>{feature}</li>
            ))}
          </ul>
          <button
            className="plan-btn"
            style={{ background: '#1a73e8', color: 'white', borderRadius: 8, padding: '8px 16px', border: 0 }}
            onClick={() => onSelect(plan.id)}
          >
            {selected === plan.id ? 'Current plan' : 'Select'}
          </button>
        </div>
      ))}
    </div>
  );
}
