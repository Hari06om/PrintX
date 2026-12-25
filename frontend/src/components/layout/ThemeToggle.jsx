import { Moon, Sun } from 'lucide-react';
import { useState } from 'react';
import { getTheme, saveTheme } from '../../utils/theme.js';

export function ThemeToggle({ className, labelClass = '' }) {
  const [theme, setTheme] = useState(getTheme);
  const next = theme === 'dark' ? 'light' : 'dark';
  const Icon = theme === 'dark' ? Sun : Moon;
  const change = () => {
    saveTheme(next);
    setTheme(next);
  };
  return (
    <button type="button" className={className} onClick={change} aria-label={`Use ${next} mode`}>
      <Icon className="size-5 shrink-0" aria-hidden="true" />
      <span className={labelClass}>{next === 'dark' ? 'Dark mode' : 'Light mode'}</span>
    </button>
  );
}
