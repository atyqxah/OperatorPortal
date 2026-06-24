import { PrismaClient } from '@prisma/client';

import { FraudUserPermissionNames, UserPermissionNames } from '../consts/permissions';
import { prismaByCompany } from '../utils/db.server';

type CompanyUser = {
  id: string;
  companyId: string;
  roleId?: string | null;
  role?: string;
};

type CreateRoleResult =
  | string[]
  | {
      success: boolean;
      message: string;
    };

type CreatePermissionResult =
  | string[]
  | {
      success: boolean;
      message: string;
    };

type RolePermissionCreateData = {
  roleId: string;
  permissionId: string;
  companyId: string;
};

const prisma = new PrismaClient();

class UserRolePermission {
  // 1. Batching Role Creation
  async createRolesByCompany(
    companyId: string,
    rolesBody?: string[]
  ): Promise<CreateRoleResult> {
    if (!companyId) {
      return {
        success: false,
        message: 'companyId is required',
      };
    }
    const rolesData = rolesBody || [
      'ADMIN',
      'CONSUMER',
      'DSR',
      'RETAILER',
      'RETAILER_STAFF',
      'OPERATOR',
      'CUSTOMER_CARE',
    ];

    const existingRoles = await prismaByCompany(companyId).role.findMany();

    const existingRoleNames = existingRoles.map(role => role.name);

    const rolesToCreate = rolesData.filter(role => !existingRoleNames.includes(role));

    if (rolesToCreate.length > 0) {
      console.log('creating roles ---');
      await prismaByCompany(companyId).role.createMany({
        data: rolesToCreate.map(role => ({ name: role, companyId })),
      });
    }
    console.log('existing roles -----');

    return rolesToCreate;
  }

  // 2. Batching Permission Creation
  async createPermissionsByCompany(companyId: string): Promise<CreatePermissionResult> {
    if (!companyId) {
      return {
        success: false,
        message: 'companyId is required',
      };
    }

    const existingPermissions = await prismaByCompany(companyId).permission.findMany();

    const existingPermissionNames = existingPermissions.map(p => p.name);

    const permissionsToCreate = Object.values(UserPermissionNames).filter(
      permission => !existingPermissionNames.includes(permission)
    );

    if (permissionsToCreate.length > 0) {
      console.log('creating permissions ---');
      await prismaByCompany(companyId).permission.createMany({
        data: permissionsToCreate.map(permission => ({
          name: permission,
          description: permission,
          companyId,
        })),
      });
    }
    console.log('already exist permissions ---');
    return permissionsToCreate;
  }

  // 3. Batching Role-Permission Assignment single
  async assignRolePermissionsByCompany(
    companyId: string,
    roleId: string
  ): Promise<RolePermissionCreateData[] | { success: boolean; message: string }> {
    if (!companyId) {
      return {
        success: false,
        message: 'companyId is required to create role permissions',
      };
    }

    const rolePermissionsData = [
      // sidebarLinks
      UserPermissionNames.CAN_VIEW_CAMPAIGNS,
      UserPermissionNames.CAN_VIEW_CUSTOMER_CARE,
      UserPermissionNames.CAN_VIEW_SETTING,
      UserPermissionNames.CAN_VIEW_ITEM_DELIVERY,
      UserPermissionNames.CAN_VIEW_REWARD_TRANSFER,
      // UserPermissionNames.CAN_VIEW_CUSTOMER_REPORT,
      // UserPermissionNames.CAN_VIEW_OTP_PAGE,

      // campaign
      UserPermissionNames.CAN_EDIT_CAM_CONFIG_HH_DELETE,
      UserPermissionNames.CAN_EDIT_CAM_CONFIG_HH_MULTIPLIER,
      UserPermissionNames.CAN_EDIT_CAM_CONFIG_HH_ADD,
      UserPermissionNames.CAN_VIEW_CAMPAIGN_SETTING,

      // receipts
      UserPermissionNames.CAN_ISSUE_RECEIPTS,
      UserPermissionNames.CAN_APPROVE_RECEIPTS,
      UserPermissionNames.CAN_REJECT_RECEIPTS,
      UserPermissionNames.CAN_EDIT_RECEIPT,
      UserPermissionNames.CAN_VIEW_PENDING_RECEIPTS,
      UserPermissionNames.CAN_VIEW_APPROVED_RECEIPTS,
      UserPermissionNames.CAN_VIEW_REJECTED_RECEIPTS,

      // customer care
      UserPermissionNames.CAN_VIEW_WALLET_HISTORY,
      UserPermissionNames.CAN_VIEW_REWARD_HISTORY,
      UserPermissionNames.CAN_VIEW_LOYALTY,
      UserPermissionNames.CAN_VIEW_TRANSACTION_HISTORY,
      UserPermissionNames.CAN_REWARD_USER,

      // setting links
      // brands
      UserPermissionNames.CAN_VIEW_BRANDS,
      UserPermissionNames.CAN_ADD_NEW_BRAND,
      UserPermissionNames.CAN_ADD_NEW_FORMAT,
      UserPermissionNames.CAN_VIEW_BRAND_DETAILS,

      // point shop
      UserPermissionNames.CAN_VIEW_POINT_SHOP,
      UserPermissionNames.CAN_ADD_POINT_SHOP,
      UserPermissionNames.CAN_ADD_POINT_SHOP_CATEGORY,
      UserPermissionNames.CAN_EDIT_POINT_SHOP,

      // rewards instance / rewards
      UserPermissionNames.CAN_VIEW_REWARDS,
      UserPermissionNames.CAN_VIEW_REWARD_DETAILS,
      UserPermissionNames.CAN_ADD_NEW_REWARD,
      UserPermissionNames.CAN_ADD_NEW_INSTANCE,
      UserPermissionNames.CAN_ADD_DUMMY_REWARD_INSTANCE,
      UserPermissionNames.CAN_EDIT_REWARD,
      UserPermissionNames.CAN_VIEW_UNUSED_REWARD_INSTANCES,
      UserPermissionNames.CAN_EDIT_UNUSED_REWARD_INSTANCES,
      UserPermissionNames.CAN_VIEW_VOUCHER_CODE,

      // uc code generator
      // UserPermissionNames.CAN_VIEW_CODE_GENERATOR,
      UserPermissionNames.CAN_VIEW_GEN_LIST,
      UserPermissionNames.CAN_CREATE_GEN_SET,
      UserPermissionNames.CAN_CREATE_SINGLE_GEN_BATCH,
      UserPermissionNames.CAN_CREATE_MULTIPLE_GEN_BATCH,

      // poslaju delivery
      UserPermissionNames.CAN_EDIT_ITEM_DELIVERY,
      UserPermissionNames.CAN_VIEW_PENDING,
      UserPermissionNames.CAN_VIEW_PROCESSING,
      UserPermissionNames.CAN_VIEW_READY_FOR_PICK_UP,
      UserPermissionNames.CAN_VIEW_PENDING_DELIVERY,
      UserPermissionNames.CAN_VIEW_DELIVERED,
      UserPermissionNames.CAN_VIEW_ISSUES,
      UserPermissionNames.CAN_VIEW_CANCELLED,
      UserPermissionNames.CAN_EDIT_PENDING,
      UserPermissionNames.CAN_EDIT_PROCESSING,
      UserPermissionNames.CAN_EDIT_READY_FOR_PICK_UP,
      UserPermissionNames.CAN_EDIT_ISSUES,

      // rewards transfer
      UserPermissionNames.CAN_EDIT_REWARD_TRANSFER,

      // retailers
      UserPermissionNames.CAN_VIEW_RETAILERS,
      UserPermissionNames.CAN_EDIT_RETAILER,
      UserPermissionNames.CAN_ADD_RETAILER_USER,
      UserPermissionNames.CAN_ADD_RETAILER,
    ];

    const customerCareRole = [
      UserPermissionNames.CAN_VIEW_CUSTOMER_CARE,

      UserPermissionNames.CAN_VIEW_WALLET_HISTORY,
      UserPermissionNames.CAN_VIEW_REWARD_HISTORY,
      UserPermissionNames.CAN_VIEW_LOYALTY,
      UserPermissionNames.CAN_VIEW_TRANSACTION_HISTORY,
      UserPermissionNames.CAN_REWARD_USER,
    ];

    const existingRolePermissions = await prismaByCompany(
      companyId
    ).rolePermission.findMany({
      where: { roleId, companyId },
    });

    const existingPermissionIds = existingRolePermissions.map(rp => rp.permissionId);

    const permissionData = await prismaByCompany(companyId).permission.findMany({
      where: { name: { in: rolePermissionsData } },
    });

    const rolePermissionsToCreate = permissionData
      .filter(permission => !existingPermissionIds.includes(permission.id))
      .map(permission => ({
        roleId,
        permissionId: permission.id,
        companyId,
      }));

    if (rolePermissionsToCreate.length > 0) {
      console.log('creating role permissions ---');
      await prismaByCompany(companyId).rolePermission.createMany({
        data: rolePermissionsToCreate,
      });
    }

    return rolePermissionsToCreate;
  }

  async assignRolePermissionsByCompanies(): Promise<void> {
    // get all companies
    const operatorRoles = await prisma.role.findMany({
      where: {
        name: 'OPERATOR',
      },
    });

    operatorRoles.forEach(async role => {
      await this.assignRolePermissionsByCompany(role.companyId, role.id);
    });
  }

  // 4. Batching Role-Permission Assignment
  async assignRoleIdsToCompanies(): Promise<CompanyUser[]> {
    // get all companies
    const companies = await prisma.company.findMany({
      select: {
        id: true,
      },
    });

    const comUsersFetch = companies.map(async com => {
      return await prismaByCompany(com.id).companyUser.findMany({
        where: {
          companyId: com.id,
          role: 'OPERATOR',
        },
        select: {
          id: true,
          companyId: true,
          roleId: true,
        },
      });
    });

    const comUsersArray = await Promise.all(comUsersFetch);

    // Flatten the array of arrays into a single array of objects
    const comUsers = comUsersArray.flat();
    // console.log('comUsers', comUsers)
    const noRoleId = comUsers.filter(comUser => !comUser.roleId);
    // console.log('no role id users ---', comUsersArray)

    comUsers.forEach(async comUser => {
      // if got roleId then skip
      if (comUser.roleId) return;

      const operatorRoleByCompany = await prismaByCompany(
        comUser.companyId
      ).role.findFirst({
        where: {
          name: 'OPERATOR',
          companyId: comUser.companyId,
        },
      });

      if (!operatorRoleByCompany) return;

      // update user roleId to operator id
      await prismaByCompany(comUser.companyId).companyUser.update({
        where: {
          id: comUser.id,
        },
        data: {
          roleId: operatorRoleByCompany.id,
        },
      });
      console.log('roleid assigned to user ----');
    });
    return noRoleId;
  }

  async checkAllCompanyHasRoles(): Promise<string[]> {
    const companies = await prisma.company.findMany({
      select: {
        id: true,
      },
    });

    // console.log('companies', companies)

    const roles = await prisma.role.findMany({
      select: {
        companyId: true,
      },
    });

    const companyIds = companies.map(com => com.id);
    const roleCompanyIds = roles.map(role => role.companyId);

    const noRoles = companyIds.filter(comId => !roleCompanyIds.includes(comId));

    return noRoles;
  }

  // additional fraud detection and user status update permissions
  // 1. Batching Permission Creation
  async createFraudDetectionPermissionsByCompany(
    companyId: string
  ): Promise<CreatePermissionResult> {
    if (!companyId) {
      return {
        success: false,
        message: 'companyId is required',
      };
    }

    const existingPermissions = await prismaByCompany(companyId).permission.findMany();

    const existingPermissionNames = existingPermissions.map(p => p.name);

    const permissionsToCreate = Object.values(FraudUserPermissionNames).filter(
      permission => !existingPermissionNames.includes(permission)
    );

    if (permissionsToCreate.length > 0) {
      console.log('creating permissions ---');
      await prismaByCompany(companyId).permission.createMany({
        data: permissionsToCreate.map(permission => ({
          name: permission,
          description: permission,
          companyId,
        })),
      });
    }
    console.log('already exist permissions ---');
    return permissionsToCreate;
  }

  // 3. Batching Role-Permission Assignment single
  async assignFraudDetectionRolePermissionsByCompany(
    companyId: string,
    roleId: string
  ): Promise<RolePermissionCreateData[] | { success: boolean; message: string }> {
    if (!companyId) {
      return {
        success: false,
        message: 'companyId is required to create role permissions',
      };
    }

    const customerFraudCaseRole = [
      FraudUserPermissionNames.CAN_VIEW_FRAUD_REPORT,
      FraudUserPermissionNames.CAN_EDIT_USER_STATUS,
      FraudUserPermissionNames.CAN_VIEW_FRAUD_DETAILS,
      FraudUserPermissionNames.CAN_EDIT_FRAUD_REPORT,
    ];

    const existingRolePermissions = await prismaByCompany(
      companyId
    ).rolePermission.findMany({
      where: { roleId, companyId },
    });

    const existingPermissionIds = existingRolePermissions.map(rp => rp.permissionId);

    const permissionData = await prismaByCompany(companyId).permission.findMany({
      where: { name: { in: customerFraudCaseRole } },
    });

    const rolePermissionsToCreate = permissionData
      .filter(permission => !existingPermissionIds.includes(permission.id))
      .map(permission => ({
        roleId,
        permissionId: permission.id,
        companyId,
      }));

    if (rolePermissionsToCreate.length > 0) {
      console.log('creating role permissions ---');
      await prismaByCompany(companyId).rolePermission.createMany({
        data: rolePermissionsToCreate,
      });
    }

    return rolePermissionsToCreate;
  }
}

export default new UserRolePermission();
