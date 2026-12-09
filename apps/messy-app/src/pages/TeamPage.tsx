import { useEffect, useState } from 'react';
import { InviteModal } from '../components/InviteModal';
import { TeamTable } from '../components/TeamTable';

interface Member {
  id: string;
  name: string;
  role: string;
}

export function TeamPage() {
  const [members, setMembers] = useState<Member[]>([]);
  const [inviting, setInviting] = useState(false);
  const [showTable, setShowTable] = useState(false);

  useEffect(() => {
    async function load() {
      const res = await fetch('/api/v2/team/members', { headers: { Accept: 'application/json' } });
      const body = await res.json();
      setMembers(body.map((m: any) => ({ id: m.id, name: m.name, role: m.role })));
    }
    load();
  }, []);

  return (
    <div className="team-page">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2 style={{ color: '#111827', fontSize: 26 }}>Your team</h2>
        <button
          style={{
            background: 'rgb(26, 115, 232)',
            color: '#fff',
            border: '1px solid rgb(21, 101, 192)',
            borderRadius: 4,
            padding: '6px 14px',
            fontSize: 14,
          }}
          onClick={() => setInviting(true)}
        >
          + Invite
        </button>
      </div>

      <p style={{ color: '#666666' }}>{members.length} people can see this workspace.</p>

      <span className="link-btn" onClick={() => setShowTable(!showTable)}>
        {showTable ? 'Show as cards' : 'Show as table'}
      </span>

      {showTable ? (
        <TeamTable />
      ) : (
        <div className="member-list">
          {members.map((member) => (
            <div key={member.id} className="member-card" style={{ border: '1px solid #e5e7eb', borderRadius: 10 }}>
              <img src={`/avatars/${member.id}.png`} width={40} height={40} />
              <strong>{member.name}</strong>
              <span className="role-pill" style={{ background: '#e8f0fe', color: '#1967d2' }}>
                {member.role}
              </span>
            </div>
          ))}
        </div>
      )}

      {inviting && <InviteModal onClose={() => setInviting(false)} />}
    </div>
  );
}
