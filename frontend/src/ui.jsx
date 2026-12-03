export const fmtDate = (s) => (s ? String(s).slice(0, 10).split('-').reverse().join('.') : '');
export const fmtDateTime = (s) =>
  new Date(s).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' });

export const STATUS_RU = {
  planned: 'запланирован', active: 'идёт', finished: 'завершён',
  scheduled: 'ожидается', cancelled: 'отменён',
  pending: 'на рассмотрении', approved: 'одобрена', rejected: 'отклонена',
};
export const POSITIONS = {
  setter: 'Связующий', outside: 'Доигровщик', middle: 'Центральный',
  opposite: 'Диагональный', libero: 'Либеро',
};

export function State({ loading, error }) {
  if (loading) return <p className="muted">Загрузка…</p>;
  if (error) return <p className="msg err">{error}</p>;
  return null;
}

export function Msg({ msg }) {
  if (!msg) return null;
  return <p className={`msg ${msg.err ? 'err' : 'ok'}`}>{msg.err || msg.ok}</p>;
}

export function SeasonSelect({ seasons, value, onChange }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)}>
      {seasons.map((s) => (
        <option key={s.id} value={s.id}>{s.name}</option>
      ))}
    </select>
  );
}

// «3:1 (25:20, 22:25, …)» или «—», если результата нет
export function Score({ match }) {
  if (match.status !== 'finished' || !match.sets?.length) return <span className="muted">—</span>;
  const h = match.sets.filter((s) => s.home > s.away).length;
  const a = match.sets.length - h;
  return (
    <span>
      <b>{h}:{a}</b>{' '}
      <span className="muted">({match.sets.map((s) => `${s.home}:${s.away}`).join(', ')})</span>
    </span>
  );
}

export function StandingsTable({ rows }) {
  if (!rows.length) return <p className="muted">В сезоне пока нет одобренных команд.</p>;
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr><th>#</th><th>Команда</th><th>И</th><th>В</th><th>П</th><th>Партии</th><th>Очки</th></tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.team_id}>
              <td>{r.place}</td><td>{r.name}</td><td>{r.played}</td><td>{r.wins}</td>
              <td>{r.losses}</td><td>{r.sets_won}:{r.sets_lost}</td><td><b>{r.points}</b></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
