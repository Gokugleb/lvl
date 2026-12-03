import { useState } from 'react';
import { api } from '../../api.js';
import { useAct, useAsync } from '../../hooks.js';
import { fmtDate, Msg, State, STATUS_RU } from '../../ui.jsx';

export default function AdminSeasons() {
  const list = useAsync(() => api('/seasons'));
  const [msg, act] = useAct(list.reload);
  const [form, setForm] = useState({ name: '', startDate: '', endDate: '', status: 'planned' });
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const changeStatus = (s, status) =>
    act(() => api(`/seasons/${s.id}`, {
      method: 'PUT',
      body: { name: s.name, startDate: s.start_date, endDate: s.end_date, status },
    }));

  return (
    <section>
      <h2>Сезоны</h2>
      <form className="inline-form" onSubmit={(e) => {
        e.preventDefault();
        act(async () => {
          await api('/seasons', { method: 'POST', body: form });
          setForm({ name: '', startDate: '', endDate: '', status: 'planned' });
        }, 'Сезон создан');
      }}>
        <input required placeholder="Название, например «Весна 2027»" value={form.name} onChange={set('name')} />
        <input type="date" required value={form.startDate} onChange={set('startDate')} />
        <input type="date" required value={form.endDate} onChange={set('endDate')} />
        <button className="btn small">Создать</button>
      </form>
      <Msg msg={msg} />
      <State loading={list.loading} error={list.error} />
      <div className="table-wrap">
        <table>
          <thead><tr><th>Название</th><th>Период</th><th>Статус</th><th /></tr></thead>
          <tbody>
            {list.data?.map((s) => (
              <tr key={s.id}>
                <td>{s.name}</td>
                <td>{fmtDate(s.start_date)} — {fmtDate(s.end_date)}</td>
                <td>
                  <select value={s.status} onChange={(e) => changeStatus(s, e.target.value)}>
                    {['planned', 'active', 'finished'].map((v) => <option key={v} value={v}>{STATUS_RU[v]}</option>)}
                  </select>
                </td>
                <td>
                  <button className="link danger" onClick={() => window.confirm(`Удалить сезон «${s.name}» вместе с матчами?`) && act(() => api(`/seasons/${s.id}`, { method: 'DELETE' }))}>
                    удалить
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
