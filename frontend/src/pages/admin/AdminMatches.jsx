import { useState } from 'react';
import { api } from '../../api.js';
import { useAct, useAsync, useSeasonPicker } from '../../hooks.js';
import { fmtDateTime, Msg, Score, SeasonSelect, State } from '../../ui.jsx';

// «25:20, 22:25, 25:18» -> [{home:25,away:20}, ...]
function parseSets(text) {
  return text
    .split(/[,;\s]+/)
    .filter(Boolean)
    .map((p) => {
      const [home, away] = p.split(':').map(Number);
      return { home, away };
    });
}

function MatchRow({ m, act }) {
  const initial = m.sets.map((s) => `${s.home}:${s.away}`).join(', ');
  const [text, setText] = useState(initial);

  return (
    <div className="card match">
      <div className="muted">{fmtDateTime(m.scheduled_at)}{m.venue ? ` · ${m.venue}` : ''}</div>
      <div className="match-row"><b>{m.home_team}</b><span className="vs">vs</span><b>{m.away_team}</b></div>
      <Score match={m} />
      {m.status === 'cancelled' ? (
        <div className="actions">
          <span className="tag">отменён</span>
          <button className="btn small ghost" onClick={() => act(() => api(`/matches/${m.id}`, { method: 'PUT', body: { status: 'scheduled' } }))}>Вернуть в расписание</button>
        </div>
      ) : (
        <div className="inline-form">
          <input placeholder="Счёт по партиям: 25:20, 22:25, 25:18" value={text} onChange={(e) => setText(e.target.value)} />
          <button className="btn small" onClick={() => act(() => api(`/matches/${m.id}/result`, { method: 'PUT', body: { sets: parseSets(text) } }), 'Результат сохранён')}>Сохранить результат</button>
          {m.status === 'finished' && (
            <button className="btn small ghost" onClick={() => act(() => api(`/matches/${m.id}/result`, { method: 'DELETE' }))}>Сбросить</button>
          )}
          {m.status === 'scheduled' && (
            <button className="btn small ghost" onClick={() => act(() => api(`/matches/${m.id}`, { method: 'PUT', body: { status: 'cancelled' } }))}>Отменить матч</button>
          )}
          <button className="link danger" onClick={() => window.confirm('Удалить матч?') && act(() => api(`/matches/${m.id}`, { method: 'DELETE' }))}>удалить</button>
        </div>
      )}
    </div>
  );
}

export default function AdminMatches() {
  const { seasons, seasonId, setSeasonId } = useSeasonPicker();
  const matches = useAsync(() => (seasonId ? api(`/matches?seasonId=${seasonId}`) : Promise.resolve([])), [seasonId]);
  const teams = useAsync(() => (seasonId ? api(`/seasons/${seasonId}/teams`) : Promise.resolve([])), [seasonId]);
  const venues = useAsync(() => api('/venues'));
  const [msg, act] = useAct(matches.reload);
  const [form, setForm] = useState({ homeTeamId: '', awayTeamId: '', venueId: '', scheduledAt: '' });
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const approved = (teams.data || []).filter((t) => t.status === 'approved');

  const create = (e) => {
    e.preventDefault();
    const body = {
      seasonId: Number(seasonId),
      homeTeamId: Number(form.homeTeamId),
      awayTeamId: Number(form.awayTeamId),
      scheduledAt: new Date(form.scheduledAt).toISOString(),
    };
    if (form.venueId) body.venueId = Number(form.venueId);
    act(async () => {
      await api('/matches', { method: 'POST', body });
      setForm({ homeTeamId: '', awayTeamId: '', venueId: '', scheduledAt: '' });
    }, 'Матч создан');
  };

  return (
    <section>
      <h2>Матчи и результаты</h2>
      <div className="toolbar"><SeasonSelect seasons={seasons} value={seasonId} onChange={setSeasonId} /></div>

      <form className="inline-form" onSubmit={create}>
        <select required value={form.homeTeamId} onChange={set('homeTeamId')}>
          <option value="">Хозяева</option>
          {approved.map((t) => <option key={t.team_id} value={t.team_id}>{t.name}</option>)}
        </select>
        <select required value={form.awayTeamId} onChange={set('awayTeamId')}>
          <option value="">Гости</option>
          {approved.map((t) => <option key={t.team_id} value={t.team_id}>{t.name}</option>)}
        </select>
        <select value={form.venueId} onChange={set('venueId')}>
          <option value="">Зал</option>
          {venues.data?.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
        </select>
        <input type="datetime-local" required value={form.scheduledAt} onChange={set('scheduledAt')} />
        <button className="btn small">Создать матч</button>
      </form>
      <p className="muted">В матчах могут участвовать только команды с одобренной заявкой на этот сезон.</p>
      <Msg msg={msg} />

      <State loading={matches.loading} error={matches.error} />
      {matches.data?.map((m) => <MatchRow key={m.id} m={m} act={act} />)}
    </section>
  );
}
