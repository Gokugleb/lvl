import { useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { useAct, useAsync, useSeasonPicker } from '../hooks.js';
import { Msg, POSITIONS, SeasonSelect, State } from '../ui.jsx';

function ProfileForm() {
  const { user, refresh } = useAuth();
  const [form, setForm] = useState({ fullName: user.fullName, phone: user.phone || '' });
  const [msg, act] = useAct();
  return (
    <form className="card form" onSubmit={(e) => {
      e.preventDefault();
      act(async () => { await api('/users/me', { method: 'PATCH', body: form }); await refresh(); }, 'Профиль сохранён');
    }}>
      <h2>Мой профиль</h2>
      <p className="muted">{user.email}</p>
      <label>Имя и фамилия<input required minLength={2} value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} /></label>
      <label>Телефон<input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></label>
      <Msg msg={msg} />
      <button className="btn">Сохранить</button>
    </form>
  );
}

function CreateTeam() {
  const { refresh } = useAuth();
  const [name, setName] = useState('');
  const [msg, act] = useAct();
  return (
    <form className="card form" onSubmit={(e) => {
      e.preventDefault();
      act(async () => { await api('/teams', { method: 'POST', body: { name } }); await refresh(); });
    }}>
      <h2>Создать команду</h2>
      <p className="muted">Вы станете капитаном и сможете подавать заявки на сезоны.</p>
      <label>Название<input required minLength={2} value={name} onChange={(e) => setName(e.target.value)} /></label>
      <Msg msg={msg} />
      <button className="btn">Создать</button>
    </form>
  );
}

function ManageTeam({ teamId }) {
  const team = useAsync(() => api(`/teams/${teamId}`), [teamId]);
  const [msg, act] = useAct(team.reload);
  const [form, setForm] = useState({ email: '', jerseyNumber: '', position: '' });
  const { seasons, seasonId, setSeasonId } = useSeasonPicker();
  const [applyMsg, applyAct] = useAct();

  const add = (e) => {
    e.preventDefault();
    const body = { email: form.email };
    if (form.jerseyNumber) body.jerseyNumber = Number(form.jerseyNumber);
    if (form.position) body.position = form.position;
    act(async () => {
      await api(`/teams/${teamId}/members`, { method: 'POST', body });
      setForm({ email: '', jerseyNumber: '', position: '' });
    }, 'Игрок добавлен');
  };

  return (
    <section className="card">
      <State loading={team.loading} error={team.error} />
      {team.data && (
        <>
          <h2>Моя команда: {team.data.name}</h2>
          <div className="table-wrap">
            <table>
              <thead><tr><th>№</th><th>Игрок</th><th>Амплуа</th><th /></tr></thead>
              <tbody>
                {team.data.members.map((m) => (
                  <tr key={m.user_id}>
                    <td>{m.jersey_number ?? '—'}</td>
                    <td>{m.full_name}</td>
                    <td>{POSITIONS[m.position] || '—'}</td>
                    <td>
                      {m.user_id !== team.data.captain_id && (
                        <button className="link danger" onClick={() => act(() => api(`/teams/${teamId}/members/${m.user_id}`, { method: 'DELETE' }))}>
                          убрать
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <form className="inline-form" onSubmit={add}>
            <input type="email" required placeholder="Email игрока (он должен быть зарегистрирован)" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            <input type="number" min="1" max="99" placeholder="№" className="short" value={form.jerseyNumber} onChange={(e) => setForm({ ...form, jerseyNumber: e.target.value })} />
            <select value={form.position} onChange={(e) => setForm({ ...form, position: e.target.value })}>
              <option value="">Амплуа</option>
              {Object.entries(POSITIONS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            <button className="btn small">Добавить</button>
          </form>
          <Msg msg={msg} />

          <h3>Заявка на сезон</h3>
          <div className="toolbar">
            <SeasonSelect seasons={seasons} value={seasonId} onChange={setSeasonId} />
            <button className="btn small" onClick={() => applyAct(() => api(`/seasons/${seasonId}/teams`, { method: 'POST', body: { teamId } }), 'Заявка подана, ждите решения администратора')}>
              Подать заявку
            </button>
          </div>
          <Msg msg={applyMsg} />
        </>
      )}
    </section>
  );
}

export default function Profile() {
  const { me } = useAuth();
  return (
    <>
      <h1>Личный кабинет</h1>
      <div className="grid2">
        <ProfileForm />
        {me.isCaptain ? <ManageTeam teamId={me.captainOf[0].id} /> : <CreateTeam />}
      </div>
    </>
  );
}
