import { useState } from 'react';
import axios from 'axios';

// New sign-up form for the growth test. Sends different field names from SignupPage.
export function SignupFormNew() {
  const [form, setForm] = useState({ fullName: '', companyName: '', emailAddress: '' });
  const [status, setStatus] = useState<'idle' | 'sending' | 'ok' | 'error'>('idle');

  async function handleSubmit() {
    setStatus('sending');
    try {
      await axios.post('/api/v2/signups', {
        full_name: form.fullName,
        company_name: form.companyName,
        email_address: form.emailAddress,
      });
      setStatus('ok');
    } catch {
      setStatus('error');
    }
  }

  return (
    <section className="signup-new" style={{ backgroundColor: '#ffffff', borderTop: '4px solid #0d6efd' }}>
      <h1 className="signup-new__title">Try Plansy free for 14 days</h1>
      <label htmlFor="signup-name">Full name</label>
      <input id="signup-name" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
      <input
        placeholder="Company name"
        value={form.companyName}
        onChange={(e) => setForm({ ...form, companyName: e.target.value })}
      />
      <input
        type="email"
        placeholder="you@work.com"
        title="We only use this to set up your account"
        value={form.emailAddress}
        onChange={(e) => setForm({ ...form, emailAddress: e.target.value })}
      />
      <button className="button button-blue button-lg" disabled={status === 'sending'} onClick={handleSubmit}>
        {status === 'sending' ? 'Signing you up...' : 'Sign up free'}
      </button>
      {status === 'ok' && <p style={{ color: 'green' }}>You are in. Welcome aboard!</p>}
      {status === 'error' && <p style={{ color: '#dc2626' }}>We could not sign you up. Please try again.</p>}
    </section>
  );
}
