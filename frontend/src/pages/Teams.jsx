import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useAsync } from '../hooks.js';
import { State } from '../ui.jsx';

export default function Teams() {
  const { data, loading, error } = useAsync(() => api('/teams'));
  return (
    <>
      <h1>Команды</h1>
      <State loading={loading} error={error} />
      <div className="grid3">
        {data?.map((t) => (
          <Link key={t.id} to={`/teams/${t.id}`} className="card link-card">
            <h3>{t.name}</h3>
            <p className="muted">Капитан: {t.captain}</p>
            <p>Игроков: {t.members_count}</p>
          </Link>
        ))}
      </div>
    </>
  );
}
