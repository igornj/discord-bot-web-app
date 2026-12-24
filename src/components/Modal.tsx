'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import styled, { keyframes } from 'styled-components';

const fadeIn = keyframes`
  from { opacity: 0; }
  to { opacity: 1; }
`;

const riseIn = keyframes`
  from { opacity: 0; transform: translateY(10px) scale(0.985); }
  to { opacity: 1; transform: translateY(0) scale(1); }
`;

const Backdrop = styled.div`
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background: var(--color-overlay);
  backdrop-filter: blur(6px);
  animation: ${fadeIn} 160ms ease-out;

  @media (max-width: 640px) {
    padding: 12px;
    align-items: flex-end;
  }
`;

const Panel = styled.div<{ $maxWidth: string }>`
  width: 100%;
  max-width: ${({ $maxWidth }) => $maxWidth};
  max-height: calc(100vh - 40px);
  overflow: auto;
  background: var(--color-surface);
  color: var(--color-text);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-lg);
  border: 1px solid var(--color-border-soft);
  animation: ${riseIn} 180ms ease-out;

  @media (max-width: 640px) {
    max-height: calc(100dvh - 24px);
    border-radius: 18px;
  }
`;

const Header = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 20px 22px 0;
`;

const Title = styled.h2`
  font-size: 18px;
  font-weight: 650;
  letter-spacing: -0.01em;
`;

const CloseButton = styled.button`
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border: 0;
  border-radius: 50%;
  background: var(--color-surface-muted);
  color: var(--color-text-secondary);
  cursor: pointer;
  transition: background 140ms ease, color 140ms ease;

  &:hover:not(:disabled) {
    background: var(--color-pressed-tint);
    color: var(--color-text);
  }

  &:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
`;

const Body = styled.div`
  padding: 18px 22px 22px;
`;

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  ariaLabel?: string;
  children: ReactNode;
  maxWidth?: string;
  closeDisabled?: boolean;
  hideCloseButton?: boolean;
  bodyPadding?: string;
  dataTestId?: string;
}

export function Modal({
  open,
  onClose,
  title,
  ariaLabel,
  children,
  maxWidth = '520px',
  closeDisabled = false,
  hideCloseButton = false,
  bodyPadding,
  dataTestId,
}: ModalProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  const closeDisabledRef = useRef(closeDisabled);

  useEffect(() => {
    onCloseRef.current = onClose;
    closeDisabledRef.current = closeDisabled;
  }, [onClose, closeDisabled]);

  useEffect(() => {
    if (!open) return;

    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const panel = panelRef.current;
    const focusables = () => {
      if (!panel) return [] as HTMLElement[];
      return Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
        (element) => element.offsetParent !== null || element === document.activeElement,
      );
    };

    const frame = window.requestAnimationFrame(() => {
      if (!panel) return;
      const preferred = panel.querySelector<HTMLElement>('[data-autofocus]');
      const items = focusables();
      (preferred ?? items[0] ?? panel).focus();
    });

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !closeDisabledRef.current) {
        event.preventDefault();
        event.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab') return;

      const items = focusables();
      if (items.length === 0) {
        event.preventDefault();
        panel?.focus();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;

      if (event.shiftKey) {
        if (active === first || active === panel || !panel?.contains(active)) {
          event.preventDefault();
          last.focus();
        }
      } else if (active === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener('keydown', handleKeyDown, true);
    return () => {
      window.cancelAnimationFrame(frame);
      document.removeEventListener('keydown', handleKeyDown, true);
      document.body.style.overflow = previousOverflow;
      previouslyFocused?.focus?.();
    };
  }, [open]);

  if (!open || typeof document === 'undefined') return null;

  const titleId = title ? `modal-title-${title.replace(/[^a-zA-Z0-9]/g, '-').toLowerCase()}` : undefined;

  return createPortal(
    <Backdrop
      data-testid={dataTestId ? `${dataTestId}-backdrop` : 'modal-backdrop'}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !closeDisabled) {
          onClose();
        }
      }}
    >
      <Panel
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-label={!title ? ariaLabel : undefined}
        tabIndex={-1}
        $maxWidth={maxWidth}
        data-testid={dataTestId}
      >
        {(title || !hideCloseButton) && (
          <Header>
            {title ? <Title id={titleId}>{title}</Title> : <span aria-hidden="true" />}
            {!hideCloseButton && (
              <CloseButton
                type="button"
                onClick={onClose}
                disabled={closeDisabled}
                aria-label="Fechar"
                title="Fechar"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path
                    d="M6 6l12 12M18 6L6 18"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                </svg>
              </CloseButton>
            )}
          </Header>
        )}
        <Body style={bodyPadding ? { padding: bodyPadding } : undefined}>{children}</Body>
      </Panel>
    </Backdrop>,
    document.body,
  );
}
