// src/common/filters/postgres-error.filter.ts
import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpStatus,
  Injectable,
  Logger,
} from '@nestjs/common';
import { QueryFailedError, DataSource } from 'typeorm';
import { Response } from 'express';

/**
 * Postgres SQLSTATE codes this filter knows about.
 * See: https://www.postgresql.org/docs/current/errcodes-appendix.html
 */
const PG_UNIQUE_VIOLATION = '23505';
const PG_FOREIGN_KEY_VIOLATION = '23503';
const PG_NOT_NULL_VIOLATION = '23502';
const PG_CHECK_VIOLATION = '23514';
const PG_STRING_TRUNCATION = '22001';
const PG_SERIALIZATION_FAILURE = '40001';
const PG_DEADLOCK_DETECTED = '40P01';

type PostgresDriverError = {
  // driver-dependent shape — these are the common fields we use
  code?: string; // SQLSTATE (e.g. '23505')
  constraint?: string; // constraint name (Postgres)
  detail?: string; // human-readable detail (contains column info)
  message?: string;
  // ... other driver-specific properties exist but we don't rely on them
};

@Injectable()
@Catch(QueryFailedError)
export class DatabaseExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(DatabaseExceptionFilter.name);

  constructor(private readonly dataSource: DataSource) {}

  public async catch(exception: QueryFailedError, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<Response>();
    const driverError = this.toDriverError(exception);

    const sqlState = driverError?.code;

    // handle by sqlstate
    switch (sqlState) {
      case PG_UNIQUE_VIOLATION:
        return this.handleUniqueViolation(driverError, res);

      case PG_FOREIGN_KEY_VIOLATION:
        return this.handleForeignKeyViolation(driverError, res);

      case PG_NOT_NULL_VIOLATION:
        return this.handleNotNullViolation(driverError, res);

      case PG_CHECK_VIOLATION:
        return this.handleCheckViolation(driverError, res);

      case PG_STRING_TRUNCATION:
        return this.handleStringTruncation(driverError, res);

      case PG_SERIALIZATION_FAILURE:
      case PG_DEADLOCK_DETECTED:
        return this.handleTransientFailure(sqlState!, driverError, res);

      default:
        // Not a Postgres error we map — rethrow so other handlers or Nest's default handle it.
        // But log first for observability.
        this.logger.error('Unhandled database error', {
          code: driverError?.code,
          message: driverError?.message,
          detail: driverError?.detail,
        });
        throw exception;
    }
  }

  // -------------------- handlers --------------------

  private async handleUniqueViolation(
    driverError: PostgresDriverError,
    res: Response,
  ) {
    const constraintName = driverError.constraint;
    let tableName = 'record';
    let columnNames: string[] = [];
    let columnOrderFromDb: string[] = [];

    // 1) Try to resolve table + columns from constraint name via information_schema
    if (constraintName) {
      try {
        const rows = (await this.dataSource.query(
          `
        SELECT tc.table_name, kcu.column_name
        FROM information_schema.table_constraints tc
        JOIN information_schema.key_column_usage kcu
          ON tc.constraint_name = kcu.constraint_name
         AND tc.constraint_schema = kcu.constraint_schema
        WHERE tc.constraint_name = $1
        ORDER BY kcu.ordinal_position;
        `,
          [constraintName],
        )) as Array<{ table_name: string; column_name: string }>;

        if (rows.length > 0) {
          tableName = rows[0].table_name;
          // preserve DB order but dedupe
          const seen = new Set<string>();
          for (const r of rows) {
            if (!seen.has(r.column_name)) {
              seen.add(r.column_name);
              columnOrderFromDb.push(r.column_name);
            }
          }
        }
      } catch (err) {
        // Non-fatal — fallback to parsing detail
        this.logger.warn(
          `Failed to query information_schema for constraint ${constraintName}: ${(err as Error).message}`,
        );
      }
    }

    // 2) Parse detail from Postgres to extract columns and values, if present
    let parsedCols: string[] = [];
    let parsedVals: string[] = [];
    if (typeof driverError.detail === 'string') {
      const parsed = this.parseConstraintDetail(driverError.detail);
      parsedCols = parsed.columns;
      parsedVals = parsed.values;
    }

    // 3) Decide final unique columns ordering:
    // Prefer DB-provided ordering (columnOrderFromDb). If absent, fall back to parsed columns.
    if (columnOrderFromDb.length > 0) {
      columnNames = columnOrderFromDb;
    } else if (parsedCols.length > 0) {
      // parsedCols may contain duplicates; dedupe preserving order
      const seen = new Set<string>();
      for (const col of parsedCols) {
        if (!seen.has(col)) {
          seen.add(col);
          columnNames.push(col);
        }
      }
    }

    // 4) Build map col -> value using parsedCols/parsedVals (first occurrence wins).
    const colValueMap = new Map<string, string>();
    for (let i = 0; i < parsedCols.length; i++) {
      const col = parsedCols[i];
      const val = parsedVals[i] ?? '';
      if (!colValueMap.has(col)) {
        colValueMap.set(col, val);
      }
    }

    // 5) If columnNames is still empty, fallback to parsing only column names from detail (without values)
    if (columnNames.length === 0 && parsedCols.length > 0) {
      const seen = new Set<string>();
      for (const col of parsedCols) {
        if (!seen.has(col)) {
          seen.add(col);
          columnNames.push(col);
        }
      }
    }

    // 6) Build interleaved parts: col1, val1, col2, val2... but only include value if available
    const interleavedParts: string[] = [];
    for (const col of columnNames) {
      interleavedParts.push(col);
      const v = colValueMap.get(col);
      if (v !== undefined && v !== '') interleavedParts.push(v);
    }

    const fieldsText =
      interleavedParts.length > 0
        ? interleavedParts.join(', ')
        : columnNames.length > 0
          ? columnNames.join(', ')
          : 'specified field';

    const plural = columnNames.length > 1 ? 'fields' : 'field';
    const message = `A ${tableName} with the ${fieldsText} already exists`;

    // final fields array should be the unique column names only (preserve order)
    const finalFields = columnNames;

    return res.status(HttpStatus.CONFLICT).json({
      statusCode: HttpStatus.CONFLICT,
      code: PG_UNIQUE_VIOLATION,
      message,
      table: tableName,
      fields: finalFields,
    });
  }

  private handleForeignKeyViolation(
    driverError: PostgresDriverError,
    res: Response,
  ) {
    // common detail: "Key (companyId)=(...) is not present in table "companies"."
    const parsed = this.parseFkDetail(driverError.detail ?? '');
    const message = parsed
      ? `Foreign key constraint fails: ${parsed.childColumn} references missing ${parsed.parentTable}`
      : 'Foreign key constraint violation';
    return res.status(HttpStatus.CONFLICT).json({
      statusCode: HttpStatus.CONFLICT,
      code: PG_FOREIGN_KEY_VIOLATION,
      message,
      ...(parsed
        ? { childColumn: parsed.childColumn, parentTable: parsed.parentTable }
        : {}),
    });
  }

  private handleNotNullViolation(
    driverError: PostgresDriverError,
    res: Response,
  ) {
    const detailText = driverError.detail ?? '';
    const missingColumns = this.parseNotNullColumns(detailText);

    const message =
      missingColumns.length > 0
        ? `Missing required field${missingColumns.length > 1 ? 's' : ''}: ${missingColumns.join(', ')}`
        : 'Null value violates not-null constraint';

    return res.status(HttpStatus.BAD_REQUEST).json({
      statusCode: HttpStatus.BAD_REQUEST,
      code: PG_NOT_NULL_VIOLATION,
      message,
      // include fields array for clients that want machine-readable info
      fields: missingColumns.length ? missingColumns : undefined,
    });
  }

  private handleCheckViolation(
    driverError: PostgresDriverError,
    res: Response,
  ) {
    // check violation detail often contains constraint name only; keep message generic
    const message = `A database check constraint was violated: ${driverError.constraint}`;
    return res.status(HttpStatus.BAD_REQUEST).json({
      statusCode: HttpStatus.BAD_REQUEST,
      code: PG_CHECK_VIOLATION,
      message,
    });
  }

  private handleStringTruncation(
    driverError: PostgresDriverError,
    res: Response,
  ) {
    const message = 'A supplied value is too long for its column';
    return res.status(HttpStatus.BAD_REQUEST).json({
      statusCode: HttpStatus.BAD_REQUEST,
      code: PG_STRING_TRUNCATION,
      message,
    });
  }

  private handleTransientFailure(
    sqlState: string,
    driverError: PostgresDriverError,
    res: Response,
  ) {
    const message =
      sqlState === PG_SERIALIZATION_FAILURE
        ? 'Transaction failed due to concurrent update / serialization error. Retry the operation.'
        : 'Deadlock detected. Retry the operation.';
    const status = HttpStatus.SERVICE_UNAVAILABLE;
    return res.status(status).json({
      status: status,
      code: sqlState,
      message,
      data: null,
    });
  }

  // -------------------- parsing helpers --------------------

  private toDriverError(exception: QueryFailedError): PostgresDriverError {
    // TypeORM keeps the DB error on .driverError (driver-dependent structure)
    return (exception as any).driverError as PostgresDriverError;
  }

  private parseColumnsFromDetail(detail: string): string[] {
    const match = /Key \((.+?)\)=\(.+?\) already exists/.exec(detail);
    if (!match || !match[1]) return [];
    return match[1]
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }

  private parseFkDetail(
    detail: string,
  ): { childColumn: string; parentTable?: string } | null {
    // Attempt to parse detail like:
    // "Key (companyId)=(1) is not present in table \"companies\"."
    const regularExpression =
      /Key \((.+?)\)=\(.+?\) is not present in table "(.+?)"/i;
    const match = regularExpression.exec(detail);
    if (match && match[1]) {
      return { childColumn: match[1].trim(), parentTable: match[2]?.trim() };
    }

    // Another possible pattern: "insert or update on table \"child\" violates foreign key constraint \"fk_name\""
    const regularExpression2 = /violates foreign key constraint "(.+?)"/i;
    if (regularExpression2.test(detail)) {
      // We can't reliably extract columns here — return generic
      return { childColumn: 'unknown' };
    }

    return null;
  }

  private parseNotNullDetail(detail: string): string | null {
    // Example: 'null value in column "foo" violates not-null constraint'
    const regex = /null value in column "(?<column>.+?)"/i;
    const match = regex.exec(detail);
    return match?.groups?.column ?? null;
  }

  /**
   * Parse Postgres not-null detail text like:
   *   'null value in column "contactEmail" violates not-null constraint'
   *
   * Returns an array of column names (usually a single item) or empty array if parsing fails.
   */
  private parseNotNullColumns(detail: string): string[] {
    const regex = /null value in column "(?<columns>.+?)"/i;
    const match = regex.exec(detail);

    if (!match || !match.groups?.columns) return [];

    // Support the unlikely case where Postgres returned a comma-separated list:
    return match.groups.columns
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }

  private parseConstraintDetail(detail: string) {
    // Example detail: Key (name, companyId)=(Marketing, 3fa85f64-...) already exists.
    const result = { columns: [] as string[], values: [] as string[] };
    if (!detail) return result;

    const m = detail.match(/Key \(([^)]+)\)=\(([^)]+)\)/);
    if (!m) return result;

    const rawCols = m[1].split(',').map((s) => s.trim());
    const rawVals = m[2]
      .split(',')
      .map((s) => s.trim().replace(/^["']|["']$/g, ''));

    result.columns = rawCols;
    result.values = rawVals;
    return result;
  }
}
