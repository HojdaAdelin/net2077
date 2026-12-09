import { useCallback, useEffect, useState } from 'react';
import { API_URL } from '../config';

export const SUPPORT_STATUS = { open: 'Open', 'in-progress': 'In progress', closed: 'Closed' };
export const SUPPORT_TYPES = { bug: 'Bug report', enhancement: 'Feature request' };
const STAFF_ROLES = {
  root: 'Root administrator', 'head-admin': 'Head admin', admin: 'Admin',
  'head-mod': 'Head moderator', mod: 'Moderator', helper: 'Helper'
};

export function supportRole(role) {
  return STAFF_ROLES[role] || 'Support';
}

export async function supportRequest(path = '', { method = 'GET', body, signal } = {}) {
  const response = await fetch(`${API_URL}/support${path}`, {
    method, signal, credentials: 'include',
    ...(body && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new Error(data?.error || data?.message || 'Support is temporarily unavailable.');
  return data;
}

export function useSupportResource(path, interval) {
  const [snapshot, setSnapshot] = useState(null);
  const [revision, advance] = useState(0);
  const refresh = useCallback(() => advance(value => value + 1), []);

  useEffect(() => {
    if (path === null) return;
    let timer;
    let request;
    const load = async () => {
      clearTimeout(timer);
      if (document.hidden || request) return;
      const current = new AbortController();
      request = current;
      try {
        const data = await supportRequest(path, { signal: current.signal });
        if (!current.signal.aborted) setSnapshot({ path, data, error: '' });
      } catch (error) {
        if (!current.signal.aborted) setSnapshot(previous => ({
          path, data: previous?.path === path ? previous.data : null, error: error.message
        }));
      } finally {
        request = null;
        if (!current.signal.aborted) timer = setTimeout(load, interval);
      }
    };
    void load();
    window.addEventListener('focus', load);
    document.addEventListener('visibilitychange', load);
    return () => {
      clearTimeout(timer);
      request?.abort();
      window.removeEventListener('focus', load);
      document.removeEventListener('visibilitychange', load);
    };
  }, [path, interval, revision]);

  return {
    data: snapshot?.path === path ? snapshot?.data : null,
    error: snapshot?.path === path ? snapshot?.error : '',
    refresh
  };
}
