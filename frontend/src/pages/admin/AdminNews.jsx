import { useState } from 'react';
import { api } from '../../api.js';
import { useAct, useAsync } from '../../hooks.js';
import { fmtDate, Msg, State } from '../../ui.jsx';

export default function AdminNews() {
  const list = useAsync(() => api('/news?limit=50'));
  const [msg, act] = useAct(list.reload);
  const [form, setForm] = useState({ title: '', body: '' });
  return (
    <section>
      <h2>Новости</h2>
      <form className="form card" onSubmit={(e) => {
        e.preventDefault();
        act(async () => { await api('/news', { method: 'POST', body: form }); setForm({ title: '', body: '' }); }, 'Новость опубликована');
      }}>
        <input required placeholder="Заголовок" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        <textarea required rows={3} placeholder="Текст новости" value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} />
        <button className="btn small">Опубликовать</button>
      </form>
      <Msg msg={msg} />
      <State loading={list.loading} error={list.error} />
      {list.data?.map((n) => (
        <article key={n.id} className="card">
          <div className="row-between">
            <h3>{n.title}</h3>
            <button className="link danger" onClick={() => window.confirm('Удалить новость?') && act(() => api(`/news/${n.id}`, { method: 'DELETE' }))}>удалить</button>
          </div>
          <p className="muted">{fmtDate(n.published_at)} · {n.author || 'админ'}</p>
          <p>{n.body}</p>
        </article>
      ))}
    </section>
  );
}
