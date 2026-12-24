'use client';

import type { ReactNode } from 'react';
import styled from 'styled-components';

import { Modal } from '@/components/Modal';

const Description = styled.div`
  color: var(--color-text-secondary);
  font-size: 14.5px;
  line-height: 1.6;

  strong {
    color: var(--color-text);
    font-weight: 600;
    overflow-wrap: anywhere;
  }

  p + p {
    margin-top: 10px;
  }
`;

const Actions = styled.div`
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 22px;
  flex-wrap: wrap;
`;

const ButtonBase = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 40px;
  padding: 0 18px;
  border-radius: var(--radius-pill);
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: background 140ms ease, opacity 140ms ease, border-color 140ms ease;

  &:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }
`;

const CancelButton = styled(ButtonBase)`
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  color: var(--color-text);

  &:hover:not(:disabled) {
    background: var(--color-bg);
  }
`;

const ConfirmButton = styled(ButtonBase)<{ $danger: boolean }>`
  border: 1px solid transparent;
  background: ${({ $danger }) => ($danger ? 'var(--color-danger)' : 'var(--color-accent)')};
  color: ${({ $danger }) =>
    $danger ? 'var(--color-on-danger)' : 'var(--color-accent-contrast)'};

  &:hover:not(:disabled) {
    background: ${({ $danger }) =>
      $danger ? 'var(--color-danger-hover)' : 'var(--color-accent-hover)'};
  }
`;

const Spinner = styled.span`
  width: 14px;
  height: 14px;
  margin-right: 8px;
  border: 2px solid currentColor;
  border-right-color: transparent;
  border-radius: 50%;
  animation: spin 700ms linear infinite;

  @keyframes spin {
    to {
      transform: rotate(360deg);
    }
  }
`;

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  children: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  danger?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel,
  cancelLabel = 'Cancelar',
  danger = false,
  loading = false,
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      maxWidth="440px"
      closeDisabled={loading}
      dataTestId="confirm-dialog"
    >
      <Description>{children}</Description>
      <Actions>
        <CancelButton type="button" onClick={onClose} disabled={loading}>
          {cancelLabel}
        </CancelButton>
        <ConfirmButton
          type="button"
          $danger={danger}
          onClick={onConfirm}
          disabled={loading}
          data-autofocus
        >
          {loading && <Spinner aria-hidden="true" />}
          {confirmLabel}
        </ConfirmButton>
      </Actions>
    </Modal>
  );
}
