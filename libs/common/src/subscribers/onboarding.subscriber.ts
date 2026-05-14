import {
  EntitySubscriberInterface,
  EventSubscriber,
  InsertEvent,
  LoadEvent,
  UpdateEvent,
} from 'typeorm';
import {
  ExpenseCategory,
  Onboarding,
  Permission,
  VilletoRole,
} from '../entities';
import { Logger } from '@nestjs/common';
import { RoleEnum as Position } from '../enums/role.enum';

@EventSubscriber()
export class OnboardingSubscriber
  implements EntitySubscriberInterface<Onboarding>
{
  constructor() {}

  logger = new Logger(OnboardingSubscriber.name);
  listenTo(): Function | string {
    return Onboarding;
  }

  afterUpdate(event: UpdateEvent<Onboarding>): Promise<any> | void {
    this.logger.log('AFTER ONBOARDING UPDATE', JSON.stringify(event.entity));
  }

  async afterInsert(event: InsertEvent<Onboarding>): Promise<any> {
    const entityManager = event.manager;
    const onboarding = event.entity as any as Onboarding;
    const createdPermissions = await entityManager
      .getRepository(Permission)
      .find();

    const expenseCategories: string[] = [
      'Travel and Transportation',
      'Meals and Entertainment',
      'Office Supplies',
      'Utilities',
      'Hardware and Equipment',
      'Salaries and Wages',
      'Marketing and Advertising',
      'Software and Subscriptions',
      'Professional Services',
      'Training and Education',
    ];

    for (const category of expenseCategories) {
      const expenseCategory = entityManager
        .getRepository(ExpenseCategory)
        .create({
          name: category,
          company: onboarding.company,
        });
      await entityManager.getRepository(ExpenseCategory).save(expenseCategory);
    }
    this.logger.log(
      `Created ${expenseCategories.length} default expense categories for company: ${onboarding.company.companyName}`,
    );

    // create/update roles from enum and attach permissions
    const roleNames = Object.values(Position);
    for (const roleName of roleNames) {
      // load existing role (attempt relations if present)
      let role = await entityManager.getRepository(VilletoRole).findOne({
        where: {
          name: roleName,
          company: { companyId: onboarding.company.companyId },
        } as any,
        relations: ['permissions'],
      } as any);

      if (!role) {
        role = entityManager.getRepository(VilletoRole).create({
          name: roleName,
          description: roleName,
          company: onboarding.company,
        }) as any;
      }

      // attach all permissions to OWNER/CONTROLLING_OFFICER, otherwise leave empty (adjust policy here if needed)
      const isOwnerOrControllingOfficer =
        roleName === Position.OWNER ||
        roleName === Position.CONTROLLING_OFFICER;
      // relation-based assignment (ManyToMany)
      role!.permissions = isOwnerOrControllingOfficer
        ? createdPermissions
        : role!.permissions || [];

      await entityManager.getRepository(VilletoRole).save(role as any);
      this.logger.log(
        `Created ${roleNames.length} default roles for comapny: ${onboarding.company.companyName}`,
      );
    }
    this.logger.log('ONBOARDING INSERTED');
  }

  afterLoad(
    entity: Onboarding,
    event?: LoadEvent<Onboarding> | undefined,
  ): Promise<any> | void {
    this.logger.log('ONBOARDING LOADED');
  }
}
