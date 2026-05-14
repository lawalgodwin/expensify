import { config } from 'dotenv';
import { DataSource, DataSourceOptions } from 'typeorm';
import { SeederOptions } from 'typeorm-extension';
import {
  Company,
  Owner,
  Onboarding,
  User,
  ControllingOfficer,
  Department,
  Permission,
  Invitation,
  VilletoRole,
  Expense,
  ExpenseCategory,
  Notifications,
  Policy,
  CompanyRole,
} from '../entities';
import { OnboardingSubscriber } from '../subscribers';
import { CompanyEmployee } from '../entities/company-emp.entity';
import { ExpenseReport } from '../entities/report.entity';

config();

const isProd = process.env.NODE_ENV === 'production';
const isDev =
  process.env.NODE_ENV === 'development' || process.env.NODE_ENV === 'dev';

const dataSourceOption: DataSourceOptions & SeederOptions = {
  type: 'postgres',
  url: process.env.DATABASE_URL,
  schema: isProd ? 'villeto' : 'villeto_test',
  synchronize: false,
  entities: [
    Onboarding,
    Company,
    User,
    Owner,
    ControllingOfficer,
    Department,
    VilletoRole,
    CompanyRole,
    Permission,
    Invitation,
    CompanyEmployee,
    Expense,
    ExpenseReport,
    ExpenseCategory,
    Notifications,
    Policy,
  ],
  subscribers: [OnboardingSubscriber],
  migrations: [__dirname + '/migrations/*{.ts,.js}'],
  seeds: [__dirname + '/seeds/*{.ts,.js}'],
  factories: [__dirname + '/factories/*{.ts,.js}'],
  poolSize: 10,
  ssl: isProd ? { rejectUnauthorized: false } : false,
  // logging: ['schema', 'info', 'warn', 'error', 'query'],
  logger: 'advanced-console',
};

console.log(dataSourceOption.schema);

export default new DataSource(dataSourceOption);
