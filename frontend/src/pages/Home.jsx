import { api } from '../api.js';
import { useAsync, useSeasonPicker } from '../hooks.js';
import { fmtDate, State, StandingsTable } from '../ui.jsx';

export default function Home() {
  const news = useAsync(() => api('/news?limit=5'));
  const { seasons, seasonId } = useSeasonPicker();
  const table = useAsync(() => (seasonId ? api(`/seasons/${seasonId}/standings`) : Promise.resolve([])), [seasonId]);
  const season = seasons.find((s) => String(s.id) === seasonId);

  return (
    <>
      <h1>Любительская волейбольная лига</h1>
      <div className="grid2">
        <section>
          <h2>Новости</h2>
          <State loading={news.loading} error={news.error} />
          {news.data?.map((n) => (
            <article key={n.id} className="card">
              <h3>{n.title}</h3>
              <p className="muted">{fmtDate(n.published_at)}</p>
              <p>{n.body}</p>
            </article>
          ))}
          {news.data?.length === 0 && <p className="muted">Новостей пока нет.</p>}
        </section>
        <section>
          <h2>Таблица{season ? ` · ${season.name}` : ''}</h2>
          <State loading={table.loading} error={table.error} />
          {table.data && <StandingsTable rows={table.data} />}
        </section>
      </div>
    </>
  );
}
