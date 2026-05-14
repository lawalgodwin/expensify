/**
 * Seed default permissions and roles.
 * - Creates CRUD permissions for all entity tables (except roles & permissions themselves)
 * - Ensures one Role record per enum value and attaches permissions
 *
 * Call this from your migration runner or a custom script after DataSource.initialize()
 */

import { Permission, VilletoRole } from '../../entities';
import { RoleEnum as Position } from '../../enums/role.enum';
import { DataSource } from 'typeorm';
import { Seeder, SeederFactoryManager } from 'typeorm-extension';

export default class PermissionsSeeder implements Seeder {
  async run(
    dataSource: DataSource,
    factoryManager: SeederFactoryManager,
  ): Promise<any> {
    const isProd = process.env.NODE_ENV === 'production';
    const schema = isProd ? 'villeto' : 'villeto_test';
    await dataSource.query(`SET search_path TO ${schema};`);
    await dataSource.query(`DELETE FROM permissions;`);

    const actions = ['create', 'read', 'update', 'delete'];

    // ensure initialized
    const initializedHere = !dataSource.isInitialized;
    if (initializedHere) await dataSource.initialize();

    try {
      const permissionRepo = dataSource.manager.getRepository(Permission);
      const roleRepo = dataSource.manager.getRepository(VilletoRole);

      // derive resources from registered entities (table names)
      const resources = dataSource.entityMetadatas
        .map((meta) => meta.tableName)
        .filter(
          (table) =>
            !!table &&
            ![
              'permissions',
              'migrations',
              'seed_history',
              'role_permissions',
              'invitations',
              'companies',
              'onboardings',
              'controlling_officers',
              'owners',
            ].includes(table),
        );

      const createdPermissions: Permission[] = [];

      for (const resource of Array.from(new Set(resources))) {
        for (const action of actions) {
          // build list of permission variants to create for this (action, resource)
          const variants: {
            name: string;
            resourceName: string;
            description: string;
          }[] = [];

          if (action === 'read') {
            // derive simple singular/plural forms (heuristic)
            const plural = resource.endsWith('s') ? resource : `${resource}s`;
            const singular = resource.endsWith('s')
              ? resource.slice(0, -1)
              : resource;

            // read single resource (detail)
            variants.push({
              name: `read:${singular}`,
              resourceName: plural,
              description: `READ ${singular} (single)`,
            });

            // read collection (list)
            if (plural !== singular) {
              variants.push({
                name: `read:${plural}`,
                resourceName: plural,
                description: `READ ${plural} (list)`,
              });
            }
          } else {
            variants.push({
              name: `${action}:${resource}`,
              resourceName: resource,
              description: `${action.toUpperCase()} ${resource}`,
            });
          }

          // create or reuse each permission variant
          for (const variant of variants) {
            let perm = await permissionRepo.findOne({
              where: { name: variant.name } as any,
            });
            if (!perm) {
              perm = new Permission({});
              ((perm.name = variant.name),
                (perm.description = variant.description),
                (perm.resource = variant.resourceName),
                (perm.action = action),
                console.log(`Creating permission: ${perm.name}`));
              await permissionRepo.save(perm as any);
            }
            createdPermissions.push(perm!);
          }
        }
      }

      // create/update roles from enum and attach permissions
      const roleNames = Object.values(Position);
      for (const roleName of roleNames) {
        // load existing role (attempt relations if present)
        let role = await roleRepo.findOne({
          where: { name: roleName } as any,
          relations: ['permissions'],
        } as any);

        if (!role) {
          role = roleRepo.create({
            name: roleName,
            description: roleName,
          }) as any;
        }

        // attach all permissions to OWNER, otherwise leave empty (adjust policy here if needed)
        const isOwnerOrControllingOfficer =
          roleName === Position.OWNER ||
          roleName === Position.CONTROLLING_OFFICER;
        // relation-based assignment (ManyToMany)
        role!.permissions = isOwnerOrControllingOfficer
          ? createdPermissions
          : role!.permissions || [];

        await roleRepo.save(role as any);
      }

      console.log(`Seeded ${createdPermissions.length} permissions`);
    } finally {
      if (initializedHere) await dataSource.destroy();
    }
  }
}
