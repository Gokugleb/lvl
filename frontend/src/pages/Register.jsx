import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { Msg } from '../ui.jsx';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ fullName: '', email: '', phone: '', password: '' });
  const [msg, setMsg] = useState(null);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    try {
      await register(form);
      navigate('/profile');
    } catch (err) {
      setMsg({ err: err.message });
    }
  };

  return (
    <form className="card form narrow" onSubmit={submit}>
      <h1>Регистрация</h1>
      <label>Имя и фамилия<input required minLength={2} value={form.fullName} onChange={set('fullName')} /></label>
      <label>Email<input type="email" required value={form.email} onChange={set('email')} /></label>
      <label>Телефон (необязательно)<input value={form.phone} onChange={set('phone')} /></label>
      <label>Пароль (минимум 8 символов)
        <input type="password" required minLength={8} value={form.password} onChange={set('password')} />
      </label>
      <Msg msg={msg} />
      <button className="btn">Создать аккаунт</button>
      <p className="muted">Уже есть аккаунт? <Link to="/login">Войти</Link></p>
    </form>
  );
}
