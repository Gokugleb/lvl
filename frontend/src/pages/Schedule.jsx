import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useAsync, useSeasonPicker } from '../hooks.js';
import { fmtDateTime, Score, SeasonSelect, State, STATUS_RU } from '../ui.jsx';

export default function Schedule() {
  const { seasons, seasonId, setSeasonId } = useSeasonPicker();
  const [teamId, setTeamId] = useState('');
  const [status, setStatus] = useState('');
  const teams = useAsync(() => api('/teams'));

  const matches = useAsync(() => {
    if (!seasonId) return Promise.resolve([]);
    const q = new URLSearchParams({ seasonId });
    if (teamId) q.set('teamId', teamId);
    if (status) q.set('status', status);
    return api(`/matches?${q}`);
  }, [seasonId, teamId, status]);

  return (
    <>
      <h1>Расписание и результаты</h1>
      <div className="toolbar">
        <SeasonSelect seasons={seasons} value={seasonId} onChange={setSeasonId} />
        <select value={teamId} onChange={(e) => setTeamId(e.target.value)}>
          <option value="">Все команды</option>
          {teams.data?.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">Любой статус</option>
          <option value="scheduled">Ожидаются</option>
          <option value="finished">Завершены</option>
          <option value="cancelled">Отменены</option>
        </select>
      </div>
      <State loading={matches.loading} error={matches.error} />
      {matches.data?.length === 0 && <p className="muted">Матчей не найдено.</p>}
      {matches.data?.map((m) => (
        <div key={m.id} className="card match">
          <div className="muted">
            {fmtDateTime(m.scheduled_at)}{m.venue ? ` · ${m.venue}` : ''}
            {m.status === 'cancelled' && <span className="tag">{STATUS_RU[m.status]}</span>}
          </div>
          <div className="match-row">
            <Link to={`/teams/${m.home_team_id}`}>{m.home_team}</Link>
            <span className="vs">vs</span>
            <Link to={`/teams/${m.away_team_id}`}>{m.away_team}</Link>
          </div>
          <Score match={m} />
        </div>
      ))}
    </>
  );
}
