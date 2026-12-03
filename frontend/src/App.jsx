import { Link, NavLink, Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth.jsx';
import Home from './pages/Home.jsx';
import Schedule from './pages/Schedule.jsx';
import Standings from './pages/Standings.jsx';
import Teams from './pages/Teams.jsx';
import TeamDetail from './pages/TeamDetail.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import Profile from './pages/Profile.jsx';
import Admin from './pages/Admin.jsx';

function Protected({ role, children }) {
  const { user, loading } = useAuth();
  if (loading) return <p className="muted">Загрузка…</p>;
  if (!user) return <Navigate to="/login" replace />;
  if (role && user.role !== role) return <p className="msg err">Недостаточно прав для просмотра этой страницы.</p>;
  return children;
}

function Nav() {
  const { user, logout } = useAuth();
  return (
    <header className="nav">
      <Link to="/" className="brand">🏐 ЛВЛ</Link>
      <nav>
        <NavLink to="/schedule">Расписание</NavLink>
        <NavLink to="/standings">Таблица</NavLink>
        <NavLink to="/teams">Команды</NavLink>
        {user?.role === 'admin' && <NavLink to="/admin">Админ-панель</NavLink>}
      </nav>
      <div className="nav-user">
        {user ? (
          <>
            <Link to="/profile">{user.fullName}</Link>
            <button className="link" onClick={logout}>Выйти</button>
          </>
        ) : (
          <>
            <Link to="/login">Вход</Link>
            <Link to="/register" className="btn small">Регистрация</Link>
          </>
        )}
      </div>
    </header>
  );
}

export default function App() {
  return (
    <>
      <Nav />
      <main className="container">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/schedule" element={<Schedule />} />
          <Route path="/standings" element={<Standings />} />
          <Route path="/teams" element={<Teams />} />
          <Route path="/teams/:id" element={<TeamDetail />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/profile" element={<Protected><Profile /></Protected>} />
          <Route path="/admin" element={<Protected role="admin"><Admin /></Protected>} />
          <Route path="*" element={<p className="muted">Страница не найдена.</p>} />
        </Routes>
      </main>
      <footer className="footer">ЛВЛ — любительская волейбольная лига · курсовой проект</footer>
    </>
  );
}
