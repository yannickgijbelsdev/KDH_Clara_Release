/* eslint-disable */
import { useEffect, useState } from 'react';

const KEY = 'clara-theme';
const EVENT = 'clara-theme-change';

export function getTheme() {
  try {
    return localStorage.getItem(KEY) === 'light' ? 'light' : 'dark';
  } catch (e) {
    return 'dark';
  }
}

export function applyTheme(theme = getTheme()) {
  const root = document.documentElement;
  root.classList.toggle('theme-dark', theme === 'dark');
  root.style.colorScheme = theme === 'dark' ? 'dark' : 'light';
}

export function setTheme(theme) {
  try { localStorage.setItem(KEY, theme); } catch (e) {}
  applyTheme(theme);
  window.dispatchEvent(new CustomEvent(EVENT, { detail: theme }));
}

export function useTheme() {
  const [theme, setState] = useState(getTheme);
  useEffect(() => {
    const onChange = (e) => setState(e.detail);
    window.addEventListener(EVENT, onChange);
    return () => window.removeEventListener(EVENT, onChange);
  }, []);
  return [theme, (next) => setTheme(next)];
}
