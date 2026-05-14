import { MigrationInterface, QueryRunner } from 'typeorm';

export class EditReportTable1777639292957 implements MigrationInterface {
  name = 'EditReportTable1777639292957';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            CREATE TYPE "villeto"."reports_policystatus_enum" AS ENUM(
                'not_evaluated',
                'passed',
                'failed',
                'warning',
                'overridden'
            )
        `);
    await queryRunner.query(`
            ALTER TABLE "villeto"."reports"
            ADD "policyStatus" "villeto"."reports_policystatus_enum" NOT NULL DEFAULT 'not_evaluated'
        `);
    await queryRunner.query(`
            CREATE TYPE "villeto"."reports_approvalstatus_enum" AS ENUM(
                'not_started',
                'pending_approval',
                'approved',
                'rejected'
            )
        `);
    await queryRunner.query(`
            ALTER TABLE "villeto"."reports"
            ADD "approvalStatus" "villeto"."reports_approvalstatus_enum" NOT NULL DEFAULT 'not_started'
        `);
    await queryRunner.query(`
            ALTER TYPE "villeto"."reports_status_enum"
            RENAME TO "reports_status_enum_old"
        `);
    await queryRunner.query(`
            CREATE TYPE "villeto"."reports_status_enum" AS ENUM(
                'draft',
                'pending_policy_check',
                'returned_for_review',
                'submitted',
                'approved',
                'rejected',
                'paid'
            )
        `);
    await queryRunner.query(`
            ALTER TABLE "villeto"."reports"
            ALTER COLUMN "status" DROP DEFAULT
        `);
    await queryRunner.query(`
            ALTER TABLE "villeto"."reports"
            ALTER COLUMN "status" TYPE "villeto"."reports_status_enum" USING "status"::"text"::"villeto"."reports_status_enum"
        `);
    await queryRunner.query(`
            ALTER TABLE "villeto"."reports"
            ALTER COLUMN "status"
            SET DEFAULT 'draft'
        `);
    await queryRunner.query(`
            DROP TYPE "villeto"."reports_status_enum_old"
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            CREATE TYPE "villeto"."reports_status_enum_old" AS ENUM('approved', 'draft', 'pending', 'rejected')
        `);
    await queryRunner.query(`
            ALTER TABLE "villeto"."reports"
            ALTER COLUMN "status" DROP DEFAULT
        `);
    await queryRunner.query(`
            ALTER TABLE "villeto"."reports"
            ALTER COLUMN "status" TYPE "villeto"."reports_status_enum_old" USING "status"::"text"::"villeto"."reports_status_enum_old"
        `);
    await queryRunner.query(`
            ALTER TABLE "villeto"."reports"
            ALTER COLUMN "status"
            SET DEFAULT 'draft'
        `);
    await queryRunner.query(`
            DROP TYPE "villeto"."reports_status_enum"
        `);
    await queryRunner.query(`
            ALTER TYPE "villeto"."reports_status_enum_old"
            RENAME TO "reports_status_enum"
        `);
    await queryRunner.query(`
            ALTER TABLE "villeto"."reports" DROP COLUMN "approvalStatus"
        `);
    await queryRunner.query(`
            DROP TYPE "villeto"."reports_approvalstatus_enum"
        `);
    await queryRunner.query(`
            ALTER TABLE "villeto"."reports" DROP COLUMN "policyStatus"
        `);
    await queryRunner.query(`
            DROP TYPE "villeto"."reports_policystatus_enum"
        `);
  }
}
