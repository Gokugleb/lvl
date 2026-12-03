import { api } from '../../api.js';
import { useAuth } from '../../auth.jsx';
import { useAct, useAsync } from '../../hooks.js';
import { fmtDate, Msg, State } from '../../ui.jsx';

export default function AdminUsers() {
  const { user: current } = useAuth();
  const list = useAsync(() => api('/users'));
  const [msg, act] = useAct(list.reload);
  return (
    <section>
      <h2>Пользователи</h2>
      <Msg msg={msg} />
      <State loading={list.loading} error={list.error} />
      <div className="table-wrap">
        <table>
          <thead><tr><th>Имя</th><th>Email</th><th>Регистрация</th><th>Роль</th><th /></tr></thead>
          <tbody>
            {list.data?.map((u) => (
              <tr key={u.id}>
                <td>{u.full_name}</td>
                <td>{u.email}</td>
                <td>{fmtDate(u.created_at)}</td>
                <td>
                  <select disabled={u.id === current.id} value={u.role} onChange={(e) => act(() => api(`/users/${u.id}/role`, { method: 'PATCH', body: { role: e.target.value } }))}>
                    <option value="player">игрок</option>
                    <option value="admin">админ</option>
                  </select>
                </td>
                <td>
                  {u.id !== current.id && (
                    <button className="link danger" onClick={() => window.confirm(`Удалить ${u.full_name}?`) && act(() => api(`/users/${u.id}`, { method: 'DELETE' }))}>удалить</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
