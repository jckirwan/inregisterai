interface Plan {
  id: string;
  name: string;
  price: number;
  features: string[];
  popular?: boolean;
}

interface PricingCardsV2Props {
  plans: Plan[];
  selected: string | null;
  onSelect: (id: string) => void;
  yearly: boolean;
}

// Redesign for the marketing page. The old PricingCards is still used in the app.
export function PricingCardsV2({ plans, selected, onSelect, yearly }: PricingCardsV2Props) {
  if (plans.length === 0) {
    return <p className="pricing-empty">No plans available right now.</p>;
  }

  return (
    <div className="pricing-grid pricing-grid--v2">
      {plans.map((plan) => (
        <div key={plan.id} className={selected === plan.id ? 'price-card price-card--selected' : 'price-card'}>
          {plan.popular && <span className="price-card-flag">Most popular</span>}
          <h3 className="price-card-title">{plan.name}</h3>
          <div className="price-card-price">
            <span className="price-card-amount">${yearly ? plan.price * 10 : plan.price}</span>
            <span className="price-card-period">{yearly ? 'per year' : 'per month'}</span>
          </div>
          <ul className="price-card-features">
            {plan.features.map((feature) => (
              <li key={feature}>{feature}</li>
            ))}
          </ul>
          <div role="button" className="cta" onClick={() => onSelect(plan.id)}>
            {selected === plan.id ? 'Selected' : 'Get started'}
          </div>
        </div>
      ))}
    </div>
  );
}
