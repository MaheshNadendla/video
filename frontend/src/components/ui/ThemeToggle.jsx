import { Moon, Sun } from 'lucide-react';
import useTheme from '../../hooks/useTheme';
import Button from './Button';

export default function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const next = theme === 'dark' ? 'light' : 'dark';
  return (
    <Button variant="ghost" size="icon" onClick={toggleTheme} aria-label={`Switch to ${next} theme`} title={`Switch to ${next} theme`}>
      {theme === 'dark' ? <Sun size={19} /> : <Moon size={19} />}
    </Button>
  );
}
