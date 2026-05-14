export const managementPermissions = [
  'view:reports',
  'manage:team',
  'approve:requests',
];

export const employeePermissions = ['view:own_data', 'submit:requests'];

export const financePermissions = [
  'view:financial_reports',
  'manage:budgets',
  'approve:expenses',
];

export const ownerPermissions = [
  'full_access',
  ...managementPermissions,
  ...financePermissions,
];

export const controllingOfficerPermissions = [
  'view:compliance_reports',
  'manage:regulatory_submissions',
];

export const beneficialOwnerPermissions = ['view:ownership_information'];
