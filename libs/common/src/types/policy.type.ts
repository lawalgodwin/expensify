export type PolicyRuleType =
  | 'spend_limit'
  | 'receipt_requirement'
  | 'time_limit'
  | 'frequency_limit';

export type PolicyTimeUnit = 'daily' | 'weekly' | 'monthly' | 'yearly';

export type Currency = 'NGN' | 'KES' | 'GHC' | 'SAR';

export type EnforcementAction = 'block' | 'notify' | 'soft_warn';

export type ScopeType = 'all' | 'specific';

export type LocationScope = 'nigeria' | 'kenya' | 'ghana' | 'south_africa';
