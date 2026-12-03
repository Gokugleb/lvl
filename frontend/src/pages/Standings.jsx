import { api } from '../api.js';
import { useAsync, useSeasonPicker } from '../hooks.js';
import { State, SeasonSelect, StandingsTable } from '../ui.jsx';

export default function Standings() {
  const { seasons, seasonId, setSeasonId, loading, error } = useSeasonPicker();
  const table = useAsync(() => (seasonId ? api(`/seasons/${seasonId}/standings`) : Promise.resolve([])), [seasonId]);
  return (
    <>
      <h1>Турнирная таблица</h1>
      <State loading={loading} error={error} />
      <div className="toolbar">
        <SeasonSelect seasons={seasons} value={seasonId} onChange={setSeasonId} />
      </div>
      <State loading={table.loading} error={table.error} />
      {table.data && <StandingsTable rows={table.data} />}
      <p className="muted">Очки: победа 3:0 и 3:1 — 3, победа 3:2 — 2, поражение 2:3 — 1.</p>
    </>
  );
}
