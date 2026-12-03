import { useEffect, useState } from 'react';
import { api } from './api.js';

// Загрузка данных: { data, error, loading, reload }
export function useAsync(fn, deps = []) {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let alive = true;
    setState((s) => ({ ...s, loading: true }));
    fn()
      .then((data) => alive && setState({ data, error: null, loading: false }))
      .catch((e) => alive && setState({ data: null, error: e.message, loading: false }));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);
  return { ...state, reload: () => setTick((t) => t + 1) };
}

// Выполнение действия с показом результата: act(() => api(...), 'Готово')
export function useAct(reload) {
  const [msg, setMsg] = useState(null);
  const act = async (fn, okText) => {
    try {
      await fn();
      setMsg(okText ? { ok: okText } : null);
      if (reload) reload();
      return true;
    } catch (e) {
      setMsg({ err: e.message });
      return false;
    }
  };
  return [msg, act];
}

// Список сезонов и выбранный сезон (по умолчанию — активный)
export function useSeasonPicker() {
  const { data: seasons, loading, error } = useAsync(() => api('/seasons'));
  const [seasonId, setSeasonId] = useState('');
  useEffect(() => {
    if (seasons?.length && !seasonId) {
      setSeasonId(String((seasons.find((s) => s.status === 'active') || seasons[0]).id));
    }
  }, [seasons, seasonId]);
  return { seasons: seasons || [], seasonId, setSeasonId, loading, error };
}
