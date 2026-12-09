import { useState } from 'react';
import { SignupFormNew } from '../components/SignupFormNew';

const USE_NEW_FORM = localStorage.getItem('new-signup') === '1';

export function SignupPage() {
  const [name, setName] = useState('');
  const [company, setCompany] = useState('');
  const [email, setEmail] = useState('');
  const [done, setDone] = useState(false);
  const [failed, setFailed] = useState(false);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    fetch('/api/v2/signups', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, company, email }),
    })
      .then((res) => (res.ok ? setDone(true) : setFailed(true)))
      .catch(() => setFailed(true));
  }

  if (USE_NEW_FORM) return <SignupFormNew />;

  if (done) {
    return <h2 style={{ color: '#2e7d32' }}>Thanks! Check your inbox to finish setting up.</h2>;
  }

  return (
    <div className="signup-card" style={{ background: 'white', border: '1px solid #ddd', borderRadius: 8 }}>
      <h2 className="signup-heading">Start your free trial</h2>
      <p style={{ color: '#757575' }}>No credit card needed. Takes less than a minute.</p>
      <form onSubmit={submit}>
        <input className="field" placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} />
        <input className="field" placeholder="Company" value={company} onChange={(e) => setCompany(e.target.value)} />
        <input className="field" type="email" placeholder="Work email" value={email} onChange={(e) => setEmail(e.target.value)} />
        {failed && <div style={{ color: '#e53935', fontSize: 13 }}>Something went wrong. Try again.</div>}
        <button type="submit" className="signup-button">
          Create account
        </button>
      </form>
      <p className="signup-small">
        By signing up you agree to our <a href="/terms">terms of service</a>.
      </p>
    </div>
  );
}
