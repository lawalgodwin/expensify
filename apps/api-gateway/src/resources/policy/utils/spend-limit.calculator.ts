import { Expense, ExpenseCategory, User } from '@app/common/entities';

export function getSpendingWindowStartTime(
  currentTime: number,
  windowSize: number,
): number {
  return currentTime - (currentTime % windowSize);
}

export function calculateCurrentSpending(
  user: User,
  category: ExpenseCategory,
  periodStart: number,
  excludeExpense?: Expense,
) {}

export function validateAgainstSpendLimit(
  currentSpending: number,
  newExpenseAmount: number,
  limit?: number,
): boolean {
  const spendLimit = limit;
  if (!spendLimit) {
    return true; // No limit set, always valid
  }
  return currentSpending + newExpenseAmount <= spendLimit;
}
