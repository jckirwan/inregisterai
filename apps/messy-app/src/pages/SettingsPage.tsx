import { useState } from 'react';
import { PlanCards } from '../components/PlanCards';
import { PrimaryButton } from '../components/PrimaryButton';

export function SettingsPage() {
  const [workspace, setWorkspace] = useState('Plansy HQ');
  const [about, setAbout] = useState('');
  const [timezone, setTimezone] = useState('UTC');
  const [plan, setPlan] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  function save() {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', '/api/v2/workspace/settings');
    xhr.setRequestHeader('Content-Type', 'application/json');
    xhr.onload = () => setSaved(xhr.status === 200);
    xhr.send(JSON.stringify({ workspaceName: workspace, description: about, tz: timezone, planId: plan }));
  }

  function deleteWorkspace() {
    if (!window.confirm('Delete this workspace? This cannot be undone.')) return;
    fetch('/api/v2/workspace', { method: 'DELETE' }).then(() => (window.location.href = '/goodbye'));
  }

  return (
    <div className="settings">
      <h2 style={{ fontSize: 24, color: '#212121', borderBottom: '1px solid #eeeeee' }}>Workspace settings</h2>

      <div className="settings-row">
        <span className="settings-label">Workspace name</span>
        <input className="settings-input" value={workspace} onChange={(e) => setWorkspace(e.target.value)} />
      </div>

      <div className="settings-row">
        <span className="settings-label">About</span>
        <textarea className="settings-input" rows={3} placeholder="Tell your team what this workspace is for" value={about} onChange={(e) => setAbout(e.target.value)} />
      </div>

      <div className="settings-row">
        <span className="settings-label">Time zone</span>
        <select className="settings-input" value={timezone} onChange={(e) => setTimezone(e.target.value)}>
          <option value="UTC">UTC</option>
          <option value="Pacific/Auckland">Auckland</option>
          <option value="America/New_York">New York</option>
        </select>
      </div>

      <h3 style={{ fontSize: 18, color: '#212121' }}>Your plan</h3>
      <PlanCards selected={plan} onSelect={setPlan} />

      <div className="settings-actions">
        <button className="save-btn" onClick={save}>
          Save changes
        </button>
        <PrimaryButton onClick={() => window.history.back()}>Back</PrimaryButton>
        {saved && <span style={{ color: 'hsl(142, 71%, 35%)' }}>Saved</span>}
      </div>

      <div className="danger-zone" style={{ border: '1px solid #f44336', background: '#fff5f5' }}>
        <h3 style={{ color: '#c62828' }}>Danger zone</h3>
        <p>Deleting a workspace removes all plans, people and history.</p>
        <a className="danger-button" onClick={deleteWorkspace}>
          Delete workspace
        </a>
      </div>
    </div>
  );
}
