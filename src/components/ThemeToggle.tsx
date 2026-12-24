'use client';

import { FiMoon, FiSun } from 'react-icons/fi';
import styled from 'styled-components';

import { useTheme } from '@/components/ThemeProvider';

const Toggle = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  flex: none;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: var(--color-text-secondary);
  cursor: pointer;
  transition: background 140ms ease, color 140ms ease;

  &:hover {
    background: var(--color-hover-tint);
    color: var(--color-text);
  }
`;

const SunIcon = styled.span`
  display: inline-flex;
  align-items: center;
  justify-content: center;

  html[data-theme='dark'] & {
    display: none;
  }
`;

const MoonIcon = styled.span`
  display: none;
  align-items: center;
  justify-content: center;

  html[data-theme='dark'] & {
    display: inline-flex;
  }
`;

export function ThemeToggle({ className }: { className?: string }) {
  const { theme, toggleTheme } = useTheme();
  const label = theme === 'dark' ? 'Ativar tema claro' : 'Ativar tema escuro';

  return (
    <Toggle
      type="button"
      className={className}
      onClick={toggleTheme}
      aria-label={label}
      title={label}
      aria-pressed={theme === 'dark'}
      data-testid="theme-toggle"
    >
      <SunIcon aria-hidden="true">
        <FiSun size={17} />
      </SunIcon>
      <MoonIcon aria-hidden="true">
        <FiMoon size={17} />
      </MoonIcon>
    </Toggle>
  );
}
