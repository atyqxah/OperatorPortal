import { PrismaClient } from '@prisma/client';

export class TestDatabase {
  private prisma: PrismaClient;
  private testCompanyId: string;
  private testCampaignId: string;
  private testCampaignName: string;

  constructor() {
    this.prisma = new PrismaClient();
    this.testCompanyId = '395e0359-89a1-46d4-a7e5-3c0ee40b567f';
    this.testCampaignId = '1a82cf7d-1e40-44a9-8687-815855835b9d';
    this.testCampaignName = 'Haleon Rewards-MY Unlimited Receipt Uploads';
  }

  /**
   * Initialize test database with seed data
   */
  async setup(): Promise<void> {
    try {
      // Create test company if it doesn't exist
      // await this.createTestCompany();

      // // Create test admin user
      // await this.createTestAdminUser();

      // // Create test customer user
      // await this.createTestCustomerUser();

      // // Create test campaigns
      // await this.createTestCampaigns();

      // // Create test retailers
      // await this.createTestRetailers();

      console.log('Test database setup completed');
    } catch (error) {
      console.error('Error setting up test database:', error);
      throw error;
    }
  }

  /**
   * Clean up test data
   */
  async cleanup(): Promise<void> {
    try {
      // Delete test data in reverse order of dependencies
      // await this.prisma.walletHistory.deleteMany({
      //   where: { companyId: this.testCompanyId },
      // });

      // await this.prisma.receipt.deleteMany({
      //   where: { companyId: this.testCompanyId },
      // });

      // await this.prisma.order.deleteMany({
      //   where: { companyId: this.testCompanyId },
      // });

      // await this.prisma.fraudcase.deleteMany({
      //   where: { companyId: this.testCompanyId },
      // });

      // await this.prisma.companyUser.deleteMany({
      //   where: { companyId: this.testCompanyId },
      // });

      // await this.prisma.appUser.deleteMany({
      //   where: { email: 'test.customer@test.com' },
      // });

      // await this.prisma.campaign.deleteMany({
      //   where: { companyId: this.testCompanyId },
      // });

      // await this.prisma.retailer.deleteMany({
      //   where: { companyId: this.testCompanyId },
      // });

      // await this.prisma.adminUser.deleteMany({
      //   where: { email: this.getTestAdminUser().email },
      // });

      // await this.prisma.company
      //   .delete({
      //     where: { id: this.testCompanyId },
      //   })
      //   .catch(() => {
      //     // Ignore if company doesn't exist
      //   });

      console.log('Test database cleanup completed');
    } catch (error) {
      console.error('Error cleaning up test database:', error);
      throw error;
    }
  }

  /**
   * Get test company ID
   */
  getTestCompanyId(): string {
    return this.testCompanyId;
  }

  getTestCampaignId(): string {
    return this.testCampaignId;
  }

  getTestCampaignName(): string {
    return this.testCampaignName;
  }

  /**
   * Get test admin user credentials
   */
  getTestAdminUser(): { email: string; password: string } {
    return {
      email: 'yuga@thedgroup.com.my',
      password: '123123',
    };
  }

  /**
   * Get test customer user data
   */
  getTestCustomerUser(): { email: string; phone: string; name: string } {
    return {
      email: 'downgrade1@gmail.com',
      phone: '60109840222',
      name: 'downgrade a',
    };
  }

  private async createTestCompany(): Promise<void> {
    const existingCompany = await this.prisma.company.findUnique({
      where: { id: this.testCompanyId },
    });

    if (!existingCompany) {
      await this.prisma.company.create({
        data: {
          id: this.testCompanyId,
          name: 'Test Company',
          configNoti: {
            authentication2Fa: 'false',
          },
        },
      });
    }
  }

  private async createTestAdminUser(): Promise<void> {
    const bcrypt = require('bcrypt');
    const hashedPassword = await bcrypt.hash('TestPassword123!', 10);

    const existingUser = await this.prisma.adminUser.findFirst({
      where: {
        email: 'test.admin@test.com',
      },
    });

    if (!existingUser) {
      await this.prisma.adminUser.create({
        data: {
          email: 'test.admin@test.com',
          password: hashedPassword,
          name: 'Test Admin',
          phone: '+60123456788',
          role: 'SUPERADMIN',
        },
      });
    }
  }

  private async createTestCustomerUser(): Promise<void> {
    const existingUser = await this.prisma.companyUser.findFirst({
      where: {
        email: 'test.customer@test.com',
        companyId: this.testCompanyId,
      },
    });

    if (!existingUser) {
      const appUser = await this.prisma.appUser.create({
        data: {
          email: 'test.customer@test.com',
          phone: '601987265123',
          name: 'Test Customer',
        },
      });
      await this.prisma.companyUser.create({
        data: {
          email: 'test.customer@test.com',
          phone: '601987265123',
          name: 'Test Customer',
          companyId: this.testCompanyId,
          status: 'ACTIVE',
          totalUnitsBalance: 1000,
          userId: appUser.id,
        },
      });
    }
  }

  private async createTestCampaigns(): Promise<void> {
    const existingCampaign = await this.prisma.campaign.findFirst({
      where: {
        name: 'Test Campaign',
        companyId: this.testCompanyId,
      },
    });

    if (!existingCampaign) {
      await this.prisma.campaign.create({
        data: {
          name: 'Test Campaign',
          description: 'A test campaign for E2E testing',
          type: 'RECEIPT',
          companyId: this.testCompanyId,
          isActive: true,
          startAt: new Date(),
          endAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days from now
          config: undefined,
          rewardDecision: 'MANUAL',
        },
      });
    }
  }

  private async createTestRetailers(): Promise<void> {
    const existingRetailer = await this.prisma.retailer.findFirst({
      where: {
        storeCode: 'TEST001',
        companyId: this.testCompanyId,
      },
    });

    if (!existingRetailer) {
      await this.prisma.retailer.create({
        data: {
          name: 'Test Retailer Store',
          storeCode: 'TEST001',
          companyId: this.testCompanyId,
          status: 'ACTIVE',
          channel: 'ONLINE',
          storeType: 'RETAIL',
          region: 'Test Region',
        },
      });
    }
  }

  async disconnect(): Promise<void> {
    await this.prisma.$disconnect();
  }
}

export const testDb = new TestDatabase();
