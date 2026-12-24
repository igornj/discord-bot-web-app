'use client';

import { createGlobalStyle } from 'styled-components';

const LIGHT_TOKENS = `
    color-scheme: light;
    --color-bg: #f5f5f7;
    --color-surface: #ffffff;
    --color-surface-muted: #ececef;
    --color-surface-translucent: rgba(255, 255, 255, 0.72);
    --color-text: #1d1d1f;
    --color-text-secondary: #5e5e63;
    --color-text-tertiary: #6f6f74;
    --color-border: #d9d9de;
    --color-border-soft: rgba(0, 0, 0, 0.08);
    --color-accent: #1d1d1f;
    --color-accent-hover: #000000;
    --color-accent-contrast: #ffffff;
    --color-brand-red: #f20b0b;
    --color-secondary: #f20b0b;
    --color-secondary-text: #c20d0d;
    --color-secondary-soft: rgba(242, 11, 11, 0.08);
    --color-secondary-border: rgba(242, 11, 11, 0.3);
    --color-focus: #f20b0b;
    --color-selection-ring: #f20b0b;
    --color-selection-tint: rgba(242, 11, 11, 0.1);
    --color-danger: #b42318;
    --color-danger-hover: #8f1d13;
    --color-danger-text: #b42318;
    --color-danger-bg: #fdecec;
    --color-danger-border: rgba(198, 40, 40, 0.32);
    --color-on-danger: #ffffff;
    --color-warning: #9a6700;
    --color-warning-bg: #fff8e1;
    --color-warning-border: rgba(154, 103, 0, 0.32);
    --color-success: #1d7a3a;
    --color-success-bg: #eaf7ee;
    --color-header-bg: rgba(245, 245, 247, 0.82);
    --color-overlay: rgba(15, 15, 18, 0.48);
    --color-hover-tint: rgba(0, 0, 0, 0.05);
    --color-pressed-tint: rgba(0, 0, 0, 0.08);
    --color-thumb-bg: #e9e9ed;
    --color-skeleton-base: #e6e6eb;
    --color-skeleton-highlight: #f2f2f5;
    --badge-upperclutch-bg: #eaf2ff;
    --badge-upperclutch-color: #1d4ed8;
    --badge-upperclutch-border: #c7dcff;
    --badge-jorge-bg: #fff2b8;
    --badge-jorge-color: #6b4f00;
    --badge-jorge-border: #f0d66e;
    --shadow-sm: 0 1px 2px rgba(0, 0, 0, 0.05), 0 1px 1px rgba(0, 0, 0, 0.03);
    --shadow-md: 0 8px 24px rgba(0, 0, 0, 0.09), 0 2px 6px rgba(0, 0, 0, 0.04);
    --shadow-lg: 0 24px 80px rgba(0, 0, 0, 0.24);
`;

const DARK_TOKENS = `
    color-scheme: dark;
    --color-bg: #0f0f11;
    --color-surface: #1c1c1e;
    --color-surface-muted: #2c2c2e;
    --color-surface-translucent: rgba(28, 28, 30, 0.72);
    --color-text: #f5f5f7;
    --color-text-secondary: #a1a1a6;
    --color-text-tertiary: #8e8e93;
    --color-border: #3a3a3c;
    --color-border-soft: rgba(255, 255, 255, 0.1);
    --color-accent: #f5f5f7;
    --color-accent-hover: #ffffff;
    --color-accent-contrast: #111113;
    --color-brand-red: #f20b0b;
    --color-secondary: #f20b0b;
    --color-secondary-text: #ff6b6b;
    --color-secondary-soft: rgba(242, 11, 11, 0.14);
    --color-secondary-border: rgba(255, 107, 107, 0.35);
    --color-focus: #ff6b6b;
    --color-selection-ring: #ff6b6b;
    --color-selection-tint: rgba(242, 11, 11, 0.18);
    --color-danger: #b42318;
    --color-danger-hover: #8f1d13;
    --color-danger-text: #ff8a8a;
    --color-danger-bg: rgba(180, 35, 24, 0.18);
    --color-danger-border: rgba(255, 138, 138, 0.35);
    --color-on-danger: #ffffff;
    --color-warning: #ffd27a;
    --color-warning-bg: rgba(255, 210, 122, 0.12);
    --color-warning-border: rgba(255, 210, 122, 0.35);
    --color-success: #6ee7a0;
    --color-success-bg: rgba(110, 231, 160, 0.12);
    --color-header-bg: rgba(15, 15, 17, 0.78);
    --color-overlay: rgba(0, 0, 0, 0.62);
    --color-hover-tint: rgba(255, 255, 255, 0.08);
    --color-pressed-tint: rgba(255, 255, 255, 0.12);
    --color-thumb-bg: #232326;
    --color-skeleton-base: #2a2a2d;
    --color-skeleton-highlight: #343438;
    --badge-upperclutch-bg: rgba(59, 130, 246, 0.18);
    --badge-upperclutch-color: #93c5fd;
    --badge-upperclutch-border: rgba(147, 197, 253, 0.35);
    --badge-jorge-bg: rgba(245, 183, 0, 0.16);
    --badge-jorge-color: #ffd666;
    --badge-jorge-border: rgba(255, 214, 102, 0.35);
    --shadow-sm: 0 1px 2px rgba(0, 0, 0, 0.5);
    --shadow-md: 0 8px 24px rgba(0, 0, 0, 0.5), 0 2px 6px rgba(0, 0, 0, 0.35);
    --shadow-lg: 0 24px 80px rgba(0, 0, 0, 0.7);
`;

export const GlobalStyles = createGlobalStyle`
  :root {
    ${LIGHT_TOKENS}
    --radius-sm: 8px;
    --radius-md: 14px;
    --radius-lg: 20px;
    --radius-pill: 999px;
    --font-sans: -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Segoe UI', Roboto, Helvetica,
      Arial, sans-serif;

    --lightbox-bg: rgba(12, 12, 15, 0.96);
    --lightbox-button-bg: rgba(255, 255, 255, 0.12);
    --lightbox-button-bg-active: rgba(255, 255, 255, 0.1);
    --lightbox-button-bg-hover: rgba(255, 255, 255, 0.22);
    --lightbox-border: rgba(255, 255, 255, 0.24);
    --lightbox-text: #ffffff;
    --lightbox-text-secondary: rgba(255, 255, 255, 0.72);
    --lightbox-text-tertiary: rgba(255, 255, 255, 0.46);
    --lightbox-focus: #ff6b6b;
    --lightbox-danger-text: #ffb4b4;
    --lightbox-danger-bg: rgba(198, 40, 40, 0.35);
    --lightbox-danger-border: rgba(255, 180, 180, 0.5);
    --lightbox-image-shadow: 0 20px 70px rgba(0, 0, 0, 0.55);
    --lightbox-scrim: rgba(0, 0, 0, 0.72);
    --lightbox-scrim-end: rgba(0, 0, 0, 0);
    --lightbox-action-bg: #ffffff;
    --lightbox-action-text: #1d1d1f;
    --lightbox-action-hover: #e9e9ed;
  }

  html[data-theme='dark'] {
    ${DARK_TOKENS}
  }

  @media (prefers-color-scheme: dark) {
    html:not([data-theme]) {
      ${DARK_TOKENS}
    }
  }

  *,
  *::before,
  *::after {
    box-sizing: border-box;
  }

  html {
    -webkit-text-size-adjust: 100%;
    text-size-adjust: 100%;
    background: var(--color-bg);
  }

  body {
    margin: 0;
    min-height: 100vh;
    background: var(--color-bg);
    color: var(--color-text);
    font-family: var(--font-sans);
    font-size: 15px;
    line-height: 1.5;
    -webkit-font-smoothing: antialiased;
    -moz-osx-font-smoothing: grayscale;
  }

  h1,
  h2,
  h3,
  h4,
  p {
    margin: 0;
  }

  a {
    color: inherit;
    text-decoration: none;
  }

  button,
  input {
    font: inherit;
  }

  button {
    color: inherit;
  }

  img {
    display: block;
    max-width: 100%;
  }

  ::selection {
    background: var(--color-secondary-soft);
  }

  :focus-visible {
    outline: 2px solid var(--color-focus);
    outline-offset: 2px;
  }

  @media (prefers-reduced-motion: reduce) {
    *,
    *::before,
    *::after {
      animation-duration: 0.001ms !important;
      animation-iteration-count: 1 !important;
      transition-duration: 0.001ms !important;
      scroll-behavior: auto !important;
    }
  }
`;
