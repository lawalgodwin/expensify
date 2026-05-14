import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, EntityManager, In, Repository } from 'typeorm';
import { parse } from 'csv-parse/sync';
import { User, Department, Company, CompanyRole } from '@app/common/entities';
import { RoleEnum, StatusEnum } from '@app/common/enums';

type CsvRecord = {
  employeeExternalId: string;
  firstName: string;
  lastName: string;
  email: string;
  jobTitle?: string | null;
  departmentName: string;
  departmentExternalId?: string | null;
  managerId?: string | null;
  roleName?: string | null;
  status?: StatusEnum | string;
};

export type DeptReport = {
  deptHeadEmployeeId: string;
  deptHeadName: string;
  reportsTo: string | null;
};

export type ImportResult = {
  success: true;
  importedUsers: number;
  updatedUsers: number;
  createdDepartments: number;
  updatedDepartments: number;
  createdRoles: number;
  deptReports: Map<string, DeptReport>;
};

@Injectable()
export class ImportService {
  constructor(private readonly dataSource: DataSource) {}

  public async importCsvBuffer(
    buffer: Buffer,
    currentUser: User,
  ): Promise<ImportResult> {
    const companyId = currentUser.company.companyId;
    if (!companyId)
      throw new BadRequestException('companyId is required for import');

    const text = buffer.toString('utf8');
    const parsed = parse(text, {
      columns: true,
      skip_empty_lines: true,
      trim: true,
    }) as unknown;

    const records = this.normalizeCsvRecords(parsed);
    this.validateRecords(records);

    return this.dataSource.transaction(async (manager: EntityManager) => {
      return this.processImportWithinTransaction(
        manager,
        records,
        companyId,
        currentUser,
      );
    });
  }

  private async processImportWithinTransaction(
    manager: EntityManager,
    records: CsvRecord[],
    companyId: string,
    currentUser: User,
  ): Promise<ImportResult> {
    const repos = {
      dept: manager.getRepository(Department),
      user: manager.getRepository(User),
      company: manager.getRepository(Company),
      role: manager.getRepository(CompanyRole),
    };

    const company = await this.validateAndGetCompany(repos.company, companyId);
    const employeeRole = await this.getDefaultRole(
      repos.role,
      companyId,
      company,
    );

    const report = {
      createdUsers: 0,
      updatedUsers: 0,
      createdDepartments: 0,
      updatedDepartments: 0,
      createdRoles: 0,
    };
    const deptReports = new Map<string, DeptReport>();

    // Process roles
    const roleNameToId = await this.processRoles(
      repos,
      records,
      company,
      currentUser,
      report,
    );

    // Process departments
    const departmentNameToId = await this.processDepartments(
      repos,
      records,
      company,
      currentUser,
      report,
    );

    // Process users (without manager assignments)
    const employeeExternalToUserId = await this.processUsers(
      repos,
      records,
      company,
      employeeRole,
      departmentNameToId,
      roleNameToId,
      report,
    );

    // Resolve and assign managers
    await this.processManagers(
      repos,
      records,
      companyId,
      employeeExternalToUserId,
    );

    // Select and update department heads
    await this.processDepartmentHeads(
      repos,
      companyId,
      departmentNameToId,
      deptReports,
    );

    return {
      success: true,
      importedUsers: report.createdUsers,
      updatedUsers: report.updatedUsers,
      createdDepartments: report.createdDepartments,
      updatedDepartments: report.updatedDepartments,
      createdRoles: report.createdRoles,
      deptReports,
    };
  }

  private async validateAndGetCompany(
    companyRepo: any,
    companyId: string,
  ): Promise<Company> {
    const company = await companyRepo.findOne({ where: { companyId } });
    if (!company)
      throw new NotFoundException(`Company not found: ${companyId}`);
    return company;
  }

  private async getDefaultRole(
    roleRepo: any,
    companyId: string,
    company: Company,
  ): Promise<CompanyRole> {
    const employeeRole = await roleRepo.findOne({
      where: { name: RoleEnum.EMPLOYEE, company: { companyId } },
    });
    if (!employeeRole)
      return roleRepo.save({
        name: RoleEnum.EMPLOYEE.toLowerCase(),
        company,
      });
    return employeeRole;
  }

  private async processRoles(
    repos: any,
    records: CsvRecord[],
    company: Company,
    currentUser: User,
    report: any,
  ): Promise<Map<string, string>> {
    const dedupRoles = this.deduplicateRoles(records);
    const roleNames = Array.from(dedupRoles).map((roleName) =>
      roleName.toLowerCase(),
    );
    const roleRepo: Repository<CompanyRole> = repos.role;

    const existingRoles = roleNames.length
      ? await roleRepo.find({
          where: {
            name: In(roleNames),
            company: { companyId: company.companyId },
          },
        })
      : [];

    const rolesToSave = this.buildRoleSaveList(
      roleNames,
      existingRoles,
      repos,
      company,
      currentUser,
      report,
    );

    const savedRoles = rolesToSave.length
      ? await roleRepo.save(rolesToSave)
      : [];

    return this.buildRoleNameToIdMap(existingRoles, savedRoles);
  }

  private deduplicateRoles(records: CsvRecord[]): Set<string> {
    const roleSet = new Set<string>();
    for (const record of records) {
      if (record.roleName && record.roleName.trim()) {
        roleSet.add(record.roleName.trim());
      }
    }
    return roleSet;
  }

  private buildRoleSaveList(
    roleNames: string[],
    existingRoles: CompanyRole[],
    repos: any,
    company: Company,
    currentUser: User,
    report: any,
  ): CompanyRole[] {
    const existingRoleMap = new Map<string, CompanyRole>();
    for (const role of existingRoles) {
      existingRoleMap.set(role.name, role);
    }

    const rolesToSave: CompanyRole[] = [];
    for (const roleName of roleNames) {
      if (!existingRoleMap.has(roleName)) {
        const newRole = repos.role.create({
          name: roleName.toLowerCase(),
        });
        newRole.company = company;
        newRole.createdBy = currentUser;
        rolesToSave.push(newRole);
        report.createdRoles++;
      }
    }
    return rolesToSave;
  }

  private buildRoleNameToIdMap(
    existingRoles: CompanyRole[],
    savedRoles: CompanyRole[],
  ): Map<string, string> {
    const roleNameToId = new Map<string, string>();
    for (const role of existingRoles) {
      roleNameToId.set(role.name, role.roleId);
    }
    for (const role of savedRoles) {
      roleNameToId.set(role.name, role.roleId);
    }
    return roleNameToId;
  }

  private async processDepartments(
    repos: any,
    records: CsvRecord[],
    company: Company,
    currentUser: User,
    report: any,
  ): Promise<Map<string, string>> {
    const deptKeyToEntry = this.deduplicateDepartments(records);
    const deptEntries = Array.from(deptKeyToEntry.entries());

    const externalIds = Array.from(
      new Set(
        deptEntries
          .map(([, entry]) => entry.externalId)
          .filter((value) => value != null) as string[],
      ),
    );
    const names = Array.from(
      new Set(deptEntries.map(([, entry]) => entry.name)),
    );

    const existingDepartments = await this.fetchExistingDepartments(
      repos.dept,
      externalIds,
      names,
      company.companyId,
    );

    const deptsToSave = this.buildDepartmentSaveList(
      deptEntries,
      existingDepartments,
      repos,
      company,
      currentUser,
      report,
    );

    const savedDepartments = deptsToSave.length
      ? await repos.dept.save(deptsToSave)
      : [];

    return this.buildDepartmentNameToIdMap(
      existingDepartments,
      savedDepartments,
    );
  }

  private deduplicateDepartments(
    records: CsvRecord[],
  ): Map<string, { externalId?: string | null; name: string }> {
    const deptKeyToEntry = new Map<
      string,
      { externalId?: string | null; name: string }
    >();
    for (const record of records) {
      const key = (record.departmentExternalId ?? record.departmentName)
        .toString()
        .trim();
      if (!deptKeyToEntry.has(key)) {
        deptKeyToEntry.set(key, {
          externalId: record.departmentExternalId ?? null,
          name: record.departmentName,
        });
      }
    }
    return deptKeyToEntry;
  }

  private async fetchExistingDepartments(
    deptRepo: any,
    externalIds: string[],
    names: string[],
    companyId: string,
  ): Promise<Department[]> {
    const existingByExternal = externalIds.length
      ? await deptRepo.find({
          where: {
            departmentExternalId: In(externalIds),
            company: { companyId },
          },
        })
      : [];
    const existingByName = names.length
      ? await deptRepo.find({
          where: { departmentName: In(names), company: { companyId } },
        })
      : [];

    const existingDepartmentsMap = new Map<string, Department>();
    for (const d of [...existingByExternal, ...existingByName])
      existingDepartmentsMap.set(d.departmentId, d);
    return Array.from(existingDepartmentsMap.values());
  }

  private buildDepartmentSaveList(
    deptEntries: Array<[string, { externalId?: string | null; name: string }]>,
    existingDepartments: Department[],
    repos: any,
    company: Company,
    currentUser: User,
    report: any,
  ): Department[] {
    const deptLookupByExternal = new Map<string, Department>();
    const deptLookupByName = new Map<string, Department>();
    for (const department of existingDepartments) {
      if (department.departmentExternalId)
        deptLookupByExternal.set(department.departmentExternalId, department);
      deptLookupByName.set(department.departmentName, department);
    }

    const deptsToSave: Department[] = [];
    for (const [, entry] of deptEntries) {
      const existing = entry.externalId
        ? deptLookupByExternal.get(entry.externalId)
        : deptLookupByName.get(entry.name);
      if (existing) {
        if (existing.departmentName !== entry.name) {
          existing.departmentName = entry.name;
          deptsToSave.push(existing);
          report.updatedDepartments++;
        }
      } else {
        const created = repos.dept.create({
          departmentExternalId: entry.externalId ?? null,
          departmentName: entry.name,
        });
        created.company = company;
        created.createdBy = currentUser;
        deptsToSave.push(created);
        report.createdDepartments++;
      }
    }
    return deptsToSave;
  }

  private buildDepartmentNameToIdMap(
    existingDepartments: Department[],
    savedDepartments: Department[],
  ): Map<string, string> {
    const departmentNameToId = new Map<string, string>();
    for (const department of existingDepartments)
      departmentNameToId.set(
        department.departmentName,
        department.departmentId,
      );
    for (const department of savedDepartments)
      departmentNameToId.set(
        department.departmentName,
        department.departmentId,
      );
    return departmentNameToId;
  }

  private async processUsers(
    repos: any,
    records: CsvRecord[],
    company: Company,
    employeeRole: CompanyRole,
    departmentNameToId: Map<string, string>,
    roleNameToId: Map<string, string>,
    report: any,
  ): Promise<Map<string, string>> {
    const employeeIds = Array.from(
      new Set(records.map((record) => record.employeeExternalId)),
    );
    const existingUsers = employeeIds.length
      ? await repos.user.find({
          where: {
            employeeExternalId: In(employeeIds),
            company: { companyId: company.companyId },
          },
        })
      : [];

    const existingUserMap = new Map<string, User>();
    for (const user of existingUsers) {
      if (user.employeeExternalId)
        existingUserMap.set(user.employeeExternalId, user);
    }

    const { usersToCreate, usersToUpdate } = await this.buildUserSaveList(
      records,
      existingUserMap,
      repos,
      departmentNameToId,
      roleNameToId,
      company,
      employeeRole,
      report,
    );

    const savedNewUsers = usersToCreate.length
      ? await repos.user.save(usersToCreate)
      : [];
    const savedUpdatedUsers = usersToUpdate.length
      ? await repos.user.save(usersToUpdate)
      : [];

    return this.buildEmployeeExternalToUserIdMap(
      existingUsers,
      savedNewUsers,
      savedUpdatedUsers,
    );
  }

  private async buildUserSaveList(
    records: CsvRecord[],
    existingUserMap: Map<string, User>,
    repos: any,
    departmentNameToId: Map<string, string>,
    roleNameToId: Map<string, string>,
    company: Company,
    employeeRole: CompanyRole,
    report: any,
  ): Promise<{ usersToCreate: User[]; usersToUpdate: User[] }> {
    const usersToCreate: User[] = [];
    const usersToUpdate: User[] = [];

    for (const rec of records) {
      const deptId = departmentNameToId.get(rec.departmentName) ?? null;
      const userRole = rec.roleName
        ? await this.getCompanyRole(
            repos,
            roleNameToId,
            rec.roleName,
            company,
            employeeRole.createdBy,
          )
        : employeeRole;

      const found = existingUserMap.get(rec.employeeExternalId);
      if (found) {
        found.firstName = rec.firstName;
        found.lastName = rec.lastName;
        found.email = rec.email;
        found.jobTitle = rec.jobTitle ?? null;
        found.departmentId = deptId;
        found.companyRole = userRole;
        usersToUpdate.push(found);
        report.updatedUsers++;
      } else {
        const newUser: User = repos.user.create({
          employeeExternalId: rec.employeeExternalId,
          firstName: rec.firstName,
          lastName: rec.lastName,
          email: rec.email,
          jobTitle: rec.jobTitle ?? null,
          departmentId: deptId,
          position: RoleEnum.EMPLOYEE,
        });
        newUser.company = company;
        newUser.companyRole = userRole;
        usersToCreate.push(newUser);
        report.createdUsers++;
      }
    }
    return { usersToCreate, usersToUpdate };
  }

  private async getCompanyRole(
    repos: any,
    roleNameToId: Map<string, string>,
    roleName: string,
    company: Company,
    currentUser: User,
  ): Promise<CompanyRole> {
    const normalizedRoleName = roleName.trim().toLowerCase();
    const roleId = roleNameToId.get(normalizedRoleName);
    if (roleId) {
      const role = await repos.role.findOne({
        where: { roleId },
      });
      if (role) return role;
    }

    const newRole = repos.role.create({
      name: normalizedRoleName,
      company,
      createdBy: currentUser,
    });
    return repos.role.save(newRole);
  }

  private buildEmployeeExternalToUserIdMap(
    existingUsers: User[],
    savedNewUsers: User[],
    savedUpdatedUsers: User[],
  ): Map<string, string> {
    const employeeExternalToUserId = new Map<string, string>();
    for (const user of existingUsers.concat(savedNewUsers, savedUpdatedUsers)) {
      if (user.employeeExternalId)
        employeeExternalToUserId.set(user.employeeExternalId, user.userId);
    }
    return employeeExternalToUserId;
  }

  private async processManagers(
    repos: any,
    records: CsvRecord[],
    companyId: string,
    employeeExternalToUserId: Map<string, string>,
  ): Promise<void> {
    const managerExternalIds = Array.from(
      new Set(
        records
          .map((record) => record.managerId)
          .filter((value): value is string => !!value),
      ),
    );

    const missingManagerExternalIds = managerExternalIds.filter(
      (managerId) => !employeeExternalToUserId.has(managerId),
    );

    if (missingManagerExternalIds.length) {
      const fetched = await repos.user.find({
        where: {
          employeeExternalId: In(missingManagerExternalIds),
          company: { companyId },
        },
      });
      for (const manager of fetched) {
        if (manager.employeeExternalId)
          employeeExternalToUserId.set(
            manager.employeeExternalId,
            manager.userId,
          );
      }
    }

    const usersToPatchManager = this.buildManagerPatchList(
      records,
      employeeExternalToUserId,
      repos,
      companyId,
    );

    if (usersToPatchManager.length) await repos.user.save(usersToPatchManager);
  }

  private buildManagerPatchList(
    records: CsvRecord[],
    employeeExternalToUserId: Map<string, string>,
    repos: any,
    companyId: string,
  ): User[] {
    const usersToPatchManager: User[] = [];
    for (const rec of records) {
      if (!rec.managerId) continue;
      const userIntId = employeeExternalToUserId.get(rec.employeeExternalId);
      const managerIntId = employeeExternalToUserId.get(rec.managerId);
      if (!userIntId)
        throw new Error(`User missing after save: ${rec.employeeExternalId}`);
      if (!managerIntId)
        throw new Error(
          `Manager not found for ${rec.employeeExternalId}: ${rec.managerId}`,
        );
      if (!this.validateUserBelongsToCompany(repos, userIntId, companyId))
        throw new Error(
          `User entity not found by id ${userIntId} in company ${companyId}`,
        );
      const userEntity = new User({});
      userEntity.userId = userIntId;
      if (userEntity.managerId !== managerIntId) {
        userEntity.managerId = managerIntId;
        usersToPatchManager.push(userEntity);
      }
    }
    return usersToPatchManager;
  }

  private async validateUserBelongsToCompany(
    repos: any,
    userId: string,
    companyId: string,
  ): Promise<boolean> {
    const userEntity = await repos.user.findOne({
      where: { userId, company: { companyId } },
    });
    return !!userEntity;
  }

  private async processDepartmentHeads(
    repos: any,
    companyId: string,
    departmentNameToId: Map<string, string>,
    deptReports: Map<string, DeptReport>,
  ): Promise<void> {
    const allDepartmentNames = Array.from(departmentNameToId.keys());
    const deptsToSaveAfterHeadPick: Department[] = [];

    for (const deptName of allDepartmentNames) {
      const deptId = departmentNameToId.get(deptName);
      if (deptId === undefined) continue;

      const usersInDept = await repos.user.find({
        where: { departmentId: deptId, company: { companyId } },
        order: { createdAt: 'ASC' },
      });
      if (!usersInDept.length) continue;

      const chosen = this.selectDepartmentHead(usersInDept);
      if (!chosen) continue;

      const deptEntity = await repos.dept.findOne({
        where: { departmentId: deptId, company: { companyId } },
      });
      if (!deptEntity) continue;

      const headName = `${chosen.firstName} ${chosen.lastName}`.trim();
      if (
        deptEntity.departmentHeadId !== chosen.userId ||
        deptEntity.departmentHeadName !== headName
      ) {
        deptEntity.departmentHeadId = chosen.userId;
        deptEntity.departmentHeadName = headName;
        deptsToSaveAfterHeadPick.push(deptEntity);
      }

      const reportsToName = await this.resolveManagerName(
        repos,
        chosen.managerId || null,
        companyId,
      );

      deptReports.set(deptName, {
        deptHeadEmployeeId: chosen.employeeExternalId ?? String(chosen.userId),
        deptHeadName: headName,
        reportsTo: reportsToName,
      });
    }

    if (deptsToSaveAfterHeadPick.length)
      await repos.dept.save(deptsToSaveAfterHeadPick);
  }

  private selectDepartmentHead(usersInDept: User[]): User | null {
    const userIdsInDept = new Set(usersInDept.map((user) => user.userId));
    const candidates = usersInDept.filter(
      (user) =>
        user.managerId === null || !userIdsInDept.has(user.managerId as string),
    );

    if (!candidates.length) return null;

    let chosen = candidates.find((candidate) => candidate.managerId === null);
    if (!chosen) {
      chosen = usersInDept.find((user) =>
        candidates.some((c) => c.userId === user.userId),
      );
    }
    return chosen ?? null;
  }

  private async resolveManagerName(
    repos: any,
    managerId: string | null,
    companyId: string,
  ): Promise<string | null> {
    if (!managerId) return null;
    const mgr = await repos.user.findOne({
      where: { userId: managerId, company: { companyId } },
    });
    return mgr ? `${mgr.firstName} ${mgr.lastName}`.trim() : null;
  }

  private normalizeCsvRecords(parsed: unknown): CsvRecord[] {
    if (!Array.isArray(parsed))
      throw new Error('CSV parse error: expected rows array');
    return parsed.map((record) => {
      const row = record as Record<string, unknown>;
      const get = (key: string) => {
        const value = row[key];
        if (value === undefined || value === null) return '';
        return String(value).trim();
      };

      return {
        employeeExternalId: get('employee_external_id'),
        firstName: get('first_name'),
        lastName: get('last_name'),
        email: get('email'),
        jobTitle: get('job_title') || null,
        departmentName: get('department_name'),
        departmentExternalId: get('department_external_id') || null,
        managerId: get('manager_id') || null,
        roleName: get('role_name') || null,
        status: (get('status') as StatusEnum | string) || StatusEnum.ACTIVE,
      };
    });
  }

  private validateRecords(records: CsvRecord[]): void {
    const seenEmp = new Set<string>();
    const seenEmail = new Set<string>();
    for (const record of records) {
      if (!record.employeeExternalId)
        throw new BadRequestException('employee_external_id required');
      if (!record.firstName || !record.lastName)
        throw new BadRequestException(
          `first and last name required for ${record.employeeExternalId}`,
        );
      if (!record.email)
        throw new BadRequestException(
          `email required for ${record.employeeExternalId}`,
        );
      if (!record.departmentName && !record.departmentExternalId)
        throw new Error(`department required for ${record.employeeExternalId}`);
      if (seenEmp.has(record.employeeExternalId))
        throw new ConflictException(
          `duplicate employee_external_id ${record.employeeExternalId}`,
        );
      seenEmp.add(record.employeeExternalId);
      if (seenEmail.has(record.email))
        throw new ConflictException(`duplicate email ${record.email}`);
      seenEmail.add(record.email);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(record.email))
        throw new BadRequestException(`invalid email ${record.email}`);
    }
  }
}
