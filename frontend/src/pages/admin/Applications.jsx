import { api } from '../../api.js';
import { useAct, useAsync, useSeasonPicker } from '../../hooks.js';
import { Msg, SeasonSelect, State, STATUS_RU } from '../../ui.jsx';

export default function Applications() {
  const { seasons, seasonId, setSeasonId } = useSeasonPicker();
  const list = useAsync(() => (seasonId ? api(`/seasons/${seasonId}/teams`) : Promise.resolve([])), [seasonId]);
  const [msg, act] = useAct(list.reload);
  const set = (teamId, status) =>
    act(() => api(`/seasons/${seasonId}/teams/${teamId}`, { method: 'PATCH', body: { status } }));

  return (
    <section>
      <h2>Заявки команд на сезон</h2>
      <div className="toolbar"><SeasonSelect seasons={seasons} value={seasonId} onChange={setSeasonId} /></div>
      <State loading={list.loading} error={list.error} />
      <Msg msg={msg} />
      {list.data?.length === 0 && <p className="muted">Заявок нет.</p>}
      <div className="table-wrap">
        <table>
          <tbody>
            {list.data?.map((r) => (
              <tr key={r.team_id}>
                <td>{r.name}</td>
                <td><span className={`tag ${r.status}`}>{STATUS_RU[r.status]}</span></td>
                <td className="actions">
                  {r.status !== 'approved' && <button className="btn small" onClick={() => set(r.team_id, 'approved')}>Одобрить</button>}
                  {r.status !== 'rejected' && <button className="btn small ghost" onClick={() => set(r.team_id, 'rejected')}>Отклонить</button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
