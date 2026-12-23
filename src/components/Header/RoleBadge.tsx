'use client';

import styled from 'styled-components';

import type { RoleBadge as RoleBadgeValue } from '@/types/api';

export const ROLE_BADGE_COLORS: Record<
  RoleBadgeValue,
  { background: string; color: string; border: string }
> = {
  UpperClutch: {
    background: '#eaf2ff',
    color: '#1d4ed8',
    border: '#c7dcff',
  },
  Jorge: {
    background: '#fff2b8',
    color: '#6b4f00',
    border: '#f0d66e',
  },
};

const Badge = styled.span<{ $badge: RoleBadgeValue }>`
  display: inline-flex;
  align-items: center;
  flex: none;
  padding: 2px 9px;
  border-radius: var(--radius-pill);
  border: 1px solid ${({ $badge }) => ROLE_BADGE_COLORS[$badge].border};
  background: ${({ $badge }) => ROLE_BADGE_COLORS[$badge].background};
  color: ${({ $badge }) => ROLE_BADGE_COLORS[$badge].color};
  font-size: 11.5px;
  font-weight: 700;
  line-height: 1.5;
  letter-spacing: 0.01em;
  white-space: nowrap;
`;

export function RoleBadge({ badge }: { badge: RoleBadgeValue }) {
  return (
    <Badge $badge={badge} data-testid="role-badge" data-badge={badge}>
      {badge}
    </Badge>
  );
}
