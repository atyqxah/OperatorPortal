import { sidebarAndSubLinks } from '~/consts/permissions';
import { prismaByCompany } from '~/utils/db.server';

class Authenticator {
  isAuthenticated(session: any) {
    // const companyId = session.get('companyId')
    const isAuthenticated = session.get('isAuthenticated');
    if (!isAuthenticated) {
      return false;
    }
    return true;
  }

  async getUserPermissions(session: any) {
    const adminUserId = session.get('adminUserId');
    const companyId = session.get('companyId');

    if (!adminUserId && !companyId) {
      return {
        permissions: [],
        userSideBarLinks: [],
        error: 'User not found',
      };
    }

    const adminUserRoles = await prismaByCompany(companyId).adminUserRole.findMany({
      where: { adminUserId: adminUserId },
      select: {
        roleId: true,
      },
    });

    const roleIds = adminUserRoles.map(role => role.roleId);
    await prismaByCompany(companyId).role.findMany({
      where: {
        id: { in: roleIds },
        companyId: companyId,
        deletedAt: null,
      },
      select: {
        id: true,
      },
    });

    const userWithPermission = await prismaByCompany(companyId).rolePermission.findMany({
      where: {
        roleId: { in: roleIds },
        companyId: companyId,
        deletedAt: null,
        permission: {
          deletedAt: null,
        },
      },
      select: {
        permissionId: true,
        permission: {
          select: {
            name: true,
          },
        },
      },
    });

    const userAllPermissions = userWithPermission.map(each => each.permission.name) || [];
    // userWithPermission?.Role?.RolePermission.map(each => each.permission.name) || [];

    const userSideBarLinks = sidebarAndSubLinks.filter(link =>
      userAllPermissions.includes(Object.keys(link)[0])
    );

    return {
      permissions: userAllPermissions,
      userSideBarLinks,
    };
  }
}

export default new Authenticator();
