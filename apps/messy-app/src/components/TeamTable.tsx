import { useEffect, useState } from 'react';
import axios from 'axios';

interface Row {
  id: string;
  fullName: string;
  userRole: string;
  lastSeen?: string;
}

// Table view of the team. Written later than TeamPage and loads the team again.
export function TeamTable() {
  const [rows, setRows] = useState<Row[]>([]);

  useEffect(() => {
    axios.get('/api/v2/team/members').then((response) => {
      const list = response.data.members ?? response.data;
      setRows(list.map((m: any) => ({ id: m.id, fullName: m.fullName, userRole: m.userRole, lastSeen: m.last_seen })));
    });
  }, []);

  function remove(id: string) {
    fetch('/api/v2/team/members/' + id, { method: 'DELETE' }).then(() => {
      setRows(rows.filter((row) => row.id !== id));
    });
  }

  return (
    <table className="team-table" style={{ borderColor: '#e5e5e5' }}>
      <thead>
        <tr style={{ background: '#fafafa', color: '#333333' }}>
          <th>Name</th>
          <th>Role</th>
          <th>Last seen</th>
          <th></th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.id}>
            <td>{row.fullName}</td>
            <td>
              <select defaultValue={row.userRole}>
                <option value="owner">Owner</option>
                <option value="editor">Editor</option>
                <option value="viewer">Viewer</option>
              </select>
            </td>
            <td style={{ color: '#999' }}>{row.lastSeen ?? 'Never'}</td>
            <td>
              <span className="remove-link" style={{ color: '#d32f2f', cursor: 'pointer' }} onClick={() => remove(row.id)}>
                Remove
              </span>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
