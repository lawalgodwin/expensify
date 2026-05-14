// import { DataSource } from 'typeorm';
// import { Seeder, SeederFactoryManager } from 'typeorm-extension';
// import { Role } from '../../entities';

// export default class RoleSeeder implements Seeder {
//   track?: boolean | undefined;
//   async run(
//     dataSource: DataSource,
//     factoryManager: SeederFactoryManager,
//   ): Promise<any> {
//     const isProd = process.env.NODE_ENV === 'production';
//     const schema = isProd ? 'villeto' : 'villeto_test';
//     await dataSource.query(`SET search_path TO ${schema};`);
//     await dataSource.query(`DELETE FROM roles;`);

//     const roles: Partial<Role>[] = [
//       {
//         name: 'OWNER',
//         description: 'Owner role with full permissions',
//       },
//       {
//         name: 'CONTROLLING_OFFICER',
//         description: 'Controlling Officer role with specific permissions',
//       },
//       {
//         name: 'FINANCE',
//         description: 'Finance role with financial permissions',
//       },
//       {
//         name: 'MANAGER',
//         description: 'Manager role with elevated permissions',
//       },
//       {
//         name: 'EMPLOYEE',
//         description: 'Employee role with basic permissions',
//       },
//       {
//         name: 'BENEFICIAL_OWNER',
//         description: 'Beneficial Owner role with ownership permissions',
//       },
//     ];

//     await dataSource.manager.getRepository(Role).save(roles);
//     return Promise.resolve();
//   }
// }
