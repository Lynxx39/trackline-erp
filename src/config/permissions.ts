import type { UserRole } from '../db/types';

export type PermissionAction =
  | 'PART_EDIT'
  | 'STOCK_MUTATE'
  | 'PART_REQUEST_CREATE'
  | 'PART_REQUEST_APPROVE'
  | 'PO_CREATE'
  | 'PO_APPROVE'
  | 'PO_RECEIVE'
  | 'PO_INVOICE_ISSUE'
  | 'UNIT_MANAGE'
  | 'WORKSHOP_LOG'
  | 'SJ_MANAGE'
  | 'CR_CREATE'
  | 'CR_APPROVE'
  | 'FINANCE_LEDGER'
  | 'FINANCE_PAY'
  | 'HR_MANAGE'
  | 'LEAVE_APPROVE';

const PERMISSIONS: Record<PermissionAction, UserRole[]> = {
  PART_EDIT: ['Owner', 'Gudang'],
  STOCK_MUTATE: ['Owner', 'Gudang'],
  PART_REQUEST_CREATE: ['Owner', 'Workshop', 'Gudang'],
  PART_REQUEST_APPROVE: ['Owner', 'Gudang'],
  PO_CREATE: ['Owner', 'Gudang'],
  PO_APPROVE: ['Owner', 'Finance'],
  PO_RECEIVE: ['Owner', 'Gudang'],
  PO_INVOICE_ISSUE: ['Owner', 'Gudang', 'Finance'],
  UNIT_MANAGE: ['Owner', 'Workshop'],
  WORKSHOP_LOG: ['Owner', 'Workshop'],
  SJ_MANAGE: ['Owner', 'Gudang', 'Workshop'],
  CR_CREATE: ['Owner', 'Workshop', 'Gudang', 'Finance', 'HRD'],
  CR_APPROVE: ['Owner', 'Finance'],
  FINANCE_LEDGER: ['Owner', 'Finance'],
  FINANCE_PAY: ['Owner', 'Finance'],
  HR_MANAGE: ['Owner', 'HRD'],
  LEAVE_APPROVE: ['Owner', 'HRD'],
};

export function canPerform(role: UserRole, action: PermissionAction): boolean {
  return PERMISSIONS[action].includes(role);
}

export function allowedRolesLabel(action: PermissionAction): string {
  return PERMISSIONS[action].join(' / ');
}
