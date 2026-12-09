import { useState } from 'react';

export function InviteModal({ onClose }: { onClose: () => void }) {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);

  async function send() {
    const res = await fetch('/api/v2/team/invitations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email_address: email }),
    });
    if (res.ok) setSent(true);
  }

  return (
    <div className="modal-backdrop" style={{ background: 'rgba(0, 0, 0, 0.45)' }} onClick={onClose}>
      <div className="modal" style={{ background: '#fff', borderRadius: 12, boxShadow: '0 8px 30px rgba(0,0,0,0.2)' }}>
        <h3 className="modal-title">Invite a teammate</h3>
        {sent ? (
          <p style={{ color: '#16a34a' }}>Invitation sent. They will get an email shortly.</p>
        ) : (
          <input
            className="modal-input"
            type="email"
            placeholder="name@company.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        )}
        <div className="modal-actions">
          <button className="modal-btn" onClick={onClose}>
            Cancel
          </button>
          <button className="modal-btn modal-btn--primary" onClick={send} disabled={!email}>
            Send invite
          </button>
        </div>
      </div>
    </div>
  );
}
