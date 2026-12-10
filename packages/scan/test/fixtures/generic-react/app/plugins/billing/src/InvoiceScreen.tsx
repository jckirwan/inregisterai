import { useId } from 'react';
import { Button, Heading } from '@acme/ui';
import { PlanCard } from '@acme/ui/composites/plan-card';
import { renderWithTheme } from '@acme/ui/testing';
import { t } from '../i18n';

export function InvoiceScreen({ id }: { id: string }) {
  const fieldId = useId();
  const pay = async () => {
    await fetch(`/api/invoices/${id}/pay`, { method: 'POST' });
  };
  const embed = () => fetch('https://www.youtube.com/oembed?url=x');
  return (
    <section style={{ color: 'var(--color-foreground, #0b1320)' }}>
      <Heading>{t('billing.title', 'Your invoices')}</Heading>
      <div className="bg-card text-card-foreground">{t('billing.note', 'Paid invoices stay here')}</div>
      <PlanCard name={id} />
      <label htmlFor={fieldId}>{t('billing.amount')}</label>
      <input id={fieldId} />
      <input hidden />
      <Button onClick={pay}>{t('billing.pay')}</Button>
      <button style={{ background: '#0f776e' }} onClick={embed}>
        {t('billing.preview')}
      </button>
    </section>
  );
}
