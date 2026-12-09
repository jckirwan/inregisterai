interface Plan {
  id: string;
  name: string;
  price: number;
  features: string[];
}

interface PricingCardsProps {
  plans: Plan[];
  selected: string | null;
  onSelect: (id: string) => void;
}

export function PricingCards({ plans, selected, onSelect }: PricingCardsProps) {
  if (plans.length === 0) {
    return <p className="pricing-empty">No plans available right now.</p>;
  }

  return (
    <div className="pricing-grid">
      {plans.map((plan) => (
        <div key={plan.id} className={selected === plan.id ? 'pricing-card pricing-card--selected' : 'pricing-card'}>
          <h3 className="pricing-card-title">{plan.name}</h3>
          <div className="pricing-card-price">
            <span className="pricing-card-amount">${plan.price}</span>
            <span className="pricing-card-period">per month</span>
          </div>
          <ul className="pricing-card-features">
            {plan.features.map((feature) => (
              <li key={feature}>{feature}</li>
            ))}
          </ul>
          <button className="btn-primary" onClick={() => onSelect(plan.id)}>
            {selected === plan.id ? 'Selected' : 'Choose plan'}
          </button>
        </div>
      ))}
    </div>
  );
}
