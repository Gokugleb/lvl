import { useParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAsync } from '../hooks.js';
import { POSITIONS, State } from '../ui.jsx';

export default function TeamDetail() {
  const { id } = useParams();
  const { data: team, loading, error } = useAsync(() => api(`/teams/${id}`), [id]);
  return (
    <>
      <State loading={loading} error={error} />
      {team && (
        <>
          <h1>{team.name}</h1>
          <p className="muted">Капитан: {team.captain}</p>
          <div className="table-wrap">
            <table>
              <thead><tr><th>№</th><th>Игрок</th><th>Амплуа</th></tr></thead>
              <tbody>
                {team.members.map((m) => (
                  <tr key={m.user_id}>
                    <td>{m.jersey_number ?? '—'}</td>
                    <td>{m.full_name}{m.user_id === team.captain_id && ' (к)'}</td>
                    <td>{POSITIONS[m.position] || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}
