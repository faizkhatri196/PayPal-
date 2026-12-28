export type OrgRole = 'OWNER' | 'ADMIN' | 'MANAGER' | 'OPERATOR' | 'VIEWER';

export type Permission =
  | 'org:read'
  | 'org:manage'
  | 'members:read'
  | 'members:manage'
  | 'contracts:read'
  | 'contracts:create'
  | 'milestones:submit'
  | 'payments:approve'
  | 'payments:capture'
  | 'payments:void'
  | 'payments:refund'
  | 'payments:reconcile'
  | 'settings:read'
  | 'settings:manage'
  | 'apikeys:manage'
  | 'audit:read';

const ROLE_RANK: Record<OrgRole, number> = {
  VIEWER: 1,
  OPERATOR: 2,
  MANAGER: 3,
  ADMIN: 4,
  OWNER: 5,
};

const PERMISSION_MIN_ROLE: Record<Permission, OrgRole> = {
  'org:read': 'VIEWER',
  'contracts:read': 'VIEWER',
  'members:read': 'VIEWER',
  'settings:read': 'VIEWER',
  'audit:read': 'VIEWER',
  'milestones:submit': 'OPERATOR',
  'payments:reconcile': 'OPERATOR',
  'contracts:create': 'MANAGER',
  'payments:approve': 'MANAGER',
  'payments:capture': 'MANAGER',
  'payments:void': 'MANAGER',
  'payments:refund': 'ADMIN',
  'members:manage': 'ADMIN',
  'settings:manage': 'ADMIN',
  'apikeys:manage': 'ADMIN',
  'org:manage': 'OWNER',
};

export function hasPermission(role: OrgRole, permission: Permission): boolean {
  const minRole = PERMISSION_MIN_ROLE[permission];
  return ROLE_RANK[role] >= ROLE_RANK[minRole];
}

export function isValidRole(role: string): role is OrgRole {
  return role in ROLE_RANK;
}

export function canAssignRole(actorRole: OrgRole, targetRole: OrgRole): boolean {
  if (actorRole === 'OWNER') return true;
  if (actorRole === 'ADMIN') return targetRole !== 'OWNER';
  return false;
}
