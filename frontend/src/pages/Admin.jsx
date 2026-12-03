import { useState } from 'react';
import Applications from './admin/Applications.jsx';
import AdminSeasons from './admin/AdminSeasons.jsx';
import AdminMatches from './admin/AdminMatches.jsx';
import AdminUsers from './admin/AdminUsers.jsx';
import AdminVenues from './admin/AdminVenues.jsx';
import AdminNews from './admin/AdminNews.jsx';

const TABS = [
  ['applications', 'Заявки', Applications],
  ['matches', 'Матчи и результаты', AdminMatches],
  ['seasons', 'Сезоны', AdminSeasons],
  ['venues', 'Залы', AdminVenues],
  ['news', 'Новости', AdminNews],
  ['users', 'Пользователи', AdminUsers],
];

export default function Admin() {
  const [tab, setTab] = useState('applications');
  const Current = TABS.find(([id]) => id === tab)[2];
  return (
    <>
      <h1>Админ-панель</h1>
      <div className="tabs">
        {TABS.map(([id, title]) => (
          <button key={id} className={id === tab ? 'tab active' : 'tab'} onClick={() => setTab(id)}>{title}</button>
        ))}
      </div>
      <Current />
    </>
  );
}
