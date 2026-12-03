import { useState } from 'react';
import { api } from '../../api.js';
import { useAct, useAsync } from '../../hooks.js';
import { Msg, State } from '../../ui.jsx';

export default function AdminVenues() {
  const list = useAsync(() => api('/venues'));
  const [msg, act] = useAct(list.reload);
  const [form, setForm] = useState({ name: '', address: '' });
  return (
    <section>
      <h2>Залы</h2>
      <form className="inline-form" onSubmit={(e) => {
        e.preventDefault();
        act(async () => { await api('/venues', { method: 'POST', body: form }); setForm({ name: '', address: '' }); }, 'Зал добавлен');
      }}>
        <input required placeholder="Название" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <input required placeholder="Адрес" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
        <button className="btn small">Добавить</button>
      </form>
      <Msg msg={msg} />
      <State loading={list.loading} error={list.error} />
      <div className="table-wrap">
        <table>
          <tbody>
            {list.data?.map((v) => (
              <tr key={v.id}>
                <td>{v.name}</td><td>{v.address}</td>
                <td><button className="link danger" onClick={() => window.confirm('Удалить зал?') && act(() => api(`/venues/${v.id}`, { method: 'DELETE' }))}>удалить</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
