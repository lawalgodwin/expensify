import { Policy, User } from '@app/common/entities';
import { LocationScope } from '@app/common/types/policy.type';

export function isUserInScope(user: User, policy: Policy): boolean {
  if (!policy.scope) {
    return true; // No scope defined, allow all users
  }

  const userRoles = user.companyRole;
  return (
    policy.scope.userRoles?.some((role) => role === userRoles.roleId) ?? false
  );
}

export function isRoleInScope(roleId: string, policy: Policy): boolean {
  if (!policy.scope) {
    return true; // No scope defined, allow all roles
  }

  return policy.scope.userRoles?.some((r) => r === roleId) ?? false;
}

export function isDepartmentInScope(
  departmentId: string,
  policy: Policy,
): boolean {
  if (!policy.scope) {
    return true; // No scope defined, allow all departments
  }

  return (
    policy.scope.departments?.some(
      (departmentId) => departmentId === departmentId,
    ) ?? false
  );
}

export function isLocationInScope(
  location: LocationScope,
  policy: Policy,
): boolean {
  if (!policy.scope) {
    return true; // No scope defined, allow all locations
  }

  return policy.scope.location === location || false;
}
