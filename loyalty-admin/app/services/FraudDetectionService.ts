import { Decimal } from '@prisma/client/runtime/library';

import { prismaByCompany } from '../utils/db.server';

// Define types for the time units
type TimeUnit = 'DAY' | 'WEEK' | 'MONTH' | 'YEAR';
type TimeDirection = 'PAST' | 'FUTURE';
type FraudDetectionType =
  | 'DIFFERENT_RECEIPT_LOCATION'
  | 'HIGH_RECEIPT_AMOUNT'
  | 'HIGH_ACCUMULATED_RECEIPT_AMOUNT'
  | 'REPEATED_PURCHASE_ON_SAME_LOCATION_BY_SAME_USER';

type UserStatus = 'ACTIVE' | 'SUSPENDED';
type ReceiptStatus = 'APPROVED' | 'PENDING' | 'REJECTED';
type FraudCaseStatus = 'ACTIVE' | 'RESOLVED';

// Define interfaces for the fraud detection config
interface FraudDetectionConfig {
  target: string;
  type: FraudDetectionType;
  threshold: number;
  cycleQty: number;
  cycleUnit: TimeUnit;
  autoSuspend: boolean;
  amount?: number;
}

interface State {
  state: string;
  receiptId: string;
}

interface Receipt {
  id: string;
  amount: Decimal;
  receiptDate: Date;
  createdAt: Date;
  retailerId?: string;
  status?: ReceiptStatus;
}

interface Retailer {
  id: string;
  state?: string;
}

interface CompanyUser {
  id: string;
  companyId: string;
  status: UserStatus;
  registeredFromProjectId: string | null;
  registeredFromProject?: Project;
}

interface Project {
  id: string;
  config: string | Record<string, any>;
}

const getCycleDate = (
  value: number,
  unit: TimeUnit | null,
  time: TimeDirection,
  date?: Date | string
): Date => {
  const units: Record<TimeUnit, number> = {
    DAY: 1,
    WEEK: 7,
    MONTH: 30,
    YEAR: 365,
  };

  const multiplier = unit ? units[unit] : null;

  if (!multiplier) {
    return new Date(0);
  }

  const daysToAdd = value * multiplier;

  const today = date ? new Date(date) : new Date();

  return time === 'PAST'
    ? new Date(today.setDate(today.getDate() - daysToAdd))
    : new Date(today.setDate(today.getDate() + daysToAdd));
};

class FraudDetectionService {
  async detectReceiptFraud(
    companyId: string,
    comUserId: string,
    receiptId: string
  ): Promise<void> {
    try {
      // find user
      const companyUser = (await prismaByCompany(companyId).companyUser.findUnique({
        where: {
          companyId,
          id: comUserId,
          registeredFromProjectId: {
            not: null,
          },
        },
        include: {
          registeredFromProject: true,
        },
      })) as CompanyUser | null;

      // if user exist, check project config if got fraud config
      if (companyUser && companyUser.registeredFromProject) {
        const project = companyUser.registeredFromProject;
        const projectConfig =
          typeof project.config === 'string'
            ? JSON.parse(project.config)
            : project.config;

        // if got fraud config
        if (
          projectConfig &&
          projectConfig.fraud_detection &&
          Array.isArray(projectConfig.fraud_detection) &&
          projectConfig.fraud_detection.length
        ) {
          // find all RECEIPT fraud target
          const receiptTypeFraudDetection = projectConfig.fraud_detection.filter(
            (config: FraudDetectionConfig) =>
              config.target && config.target.toUpperCase() === 'RECEIPT'
          );

          // loop all configs
          if (receiptTypeFraudDetection.length) {
            for (let i = 0; i < receiptTypeFraudDetection.length; i++) {
              const fraudDetectionConfig = receiptTypeFraudDetection[i];

              const type = fraudDetectionConfig.type || null;
              const threshold = fraudDetectionConfig.threshold || Infinity;
              const cycleQty = fraudDetectionConfig.cycleQty;
              const cycleUnit = fraudDetectionConfig.cycleUnit;
              const autoSuspend = fraudDetectionConfig.autoSuspend || false;

              switch (type) {
                // if type is different receipt state
                case 'DIFFERENT_RECEIPT_LOCATION':
                  {
                    // check current approved receipt
                    const targetReceipt = (await prismaByCompany(
                      companyId
                    ).receipt.findUnique({
                      where: {
                        id: receiptId,
                        companyId,
                        comUserId,
                        retailerId: {
                          not: null,
                        },
                      },
                      select: {
                        id: true,
                        receiptDate: true,
                        createdAt: true,
                        retailerId: true,
                      },
                    })) as Receipt | null;

                    if (targetReceipt) {
                      // take all receipts in range with retailerId
                      const receipts = (await prismaByCompany(companyId).receipt.findMany(
                        {
                          where: {
                            companyId,
                            comUserId,
                            status: 'APPROVED',
                            retailerId: {
                              not: null,
                            },
                            receiptDate: {
                              ...(getCycleDate(
                                cycleQty,
                                cycleUnit,
                                'PAST',
                                targetReceipt.receiptDate
                              ) && {
                                gte: getCycleDate(
                                  cycleQty,
                                  cycleUnit,
                                  'PAST',
                                  targetReceipt.receiptDate
                                ),
                              }),
                              lte: targetReceipt.receiptDate,
                            },
                          },
                          orderBy: {
                            receiptDate: 'desc', // Sort by createdAt in descending order (latest first)
                          },
                          take: threshold,
                        }
                      )) as Receipt[];

                      if (receipts.length && receipts.length >= threshold) {
                        const states: State[] = [];
                        receipts.reverse();

                        for (let j = 0; j < receipts.length; j++) {
                          const receipt = receipts[j];

                          // check all receipts retailer state
                          const retailer = (await prismaByCompany(
                            companyId
                          ).retailer.findUnique({
                            where: {
                              id: receipt.retailerId!,
                              companyId,
                              state: {
                                not: null,
                              },
                            },
                            select: {
                              id: true,
                              state: true,
                            },
                          })) as Retailer | null;

                          if (retailer && retailer.state) {
                            const state = retailer.state.toUpperCase();
                            const exist = states.some(s => s.state === state);
                            if (!exist)
                              states.push({
                                state,
                                receiptId: receipt.id,
                              });
                          }
                        }

                        // if states different is more than threshold
                        if (states.length >= threshold) {
                          const newFraudCase = await prismaByCompany(
                            companyId
                          ).fraudcase.create({
                            data: {
                              setting: { ...fraudDetectionConfig },
                              type: fraudDetectionConfig.type,
                              firstHappenedDate: new Date(targetReceipt.createdAt),
                              lastHappenedDate: new Date(targetReceipt.createdAt),
                              lastScannedDate: new Date(),
                              comUserId: companyUser.id,
                              companyId,
                              projectId: companyUser.registeredFromProjectId!,
                              status: 'ACTIVE' as FraudCaseStatus,
                            },
                          });

                          if (newFraudCase) {
                            // create fraudcase history
                            for (const state of states) {
                              await prismaByCompany(companyId).fraudCaseHistory.create({
                                data: {
                                  value: state.state,
                                  source: 'RECEIPT',
                                  sourceId: state.receiptId,
                                  comUserId: companyUser.id,
                                  projectId: companyUser.registeredFromProjectId!,
                                  fraudCaseId: newFraudCase.id,
                                  companyId,
                                },
                              });
                            }
                          }

                          if (autoSuspend && companyUser.status === 'ACTIVE') {
                            // create user status update activity
                            await prismaByCompany(companyId).activity.create({
                              data: {
                                activity: 'SYSTEM_UPDATE_USER_STATUS_TO_SUSPENDED',
                                metadata: {
                                  updatedBy: 'SYSTEM',
                                  detectedFrom: 'FRAUD_DETECTION',
                                  type,
                                  fraudcaseConfig: fraudDetectionConfig,
                                },
                                comUserId,
                                companyId,
                                projectId: companyUser.registeredFromProjectId!,
                              },
                            });
                            // update user status to SUS
                            await prismaByCompany(companyId).companyUser.update({
                              where: {
                                id: companyUser.id,
                                companyId,
                              },
                              data: { status: 'SUSPENDED' as UserStatus },
                            });
                          }
                        }
                      }
                    }
                  }
                  break;

                // if type is high receipt amount
                case 'HIGH_RECEIPT_AMOUNT':
                  {
                    // check if config have maxAmount
                    const maxAmount = fraudDetectionConfig.amount;
                    if (maxAmount) {
                      // check current approved receipt
                      const targetReceipt = (await prismaByCompany(
                        companyId
                      ).receipt.findUnique({
                        where: {
                          id: receiptId,
                          companyId,
                          comUserId,
                        },
                        select: {
                          id: true,
                          amount: true,
                          receiptDate: true,
                          createdAt: true,
                        },
                      })) as Receipt | null;

                      if (targetReceipt) {
                        // take all receipts in range
                        const receipts = (await prismaByCompany(
                          companyId
                        ).receipt.findMany({
                          where: {
                            companyId,
                            comUserId,
                            status: 'APPROVED',
                            amount: {
                              gte: maxAmount,
                            },
                            receiptDate: {
                              ...(getCycleDate(
                                cycleQty,
                                cycleUnit,
                                'PAST',
                                targetReceipt.receiptDate
                              ) && {
                                gte: getCycleDate(
                                  cycleQty,
                                  cycleUnit,
                                  'PAST',
                                  targetReceipt.receiptDate
                                ),
                              }),
                              lte: targetReceipt.receiptDate,
                            },
                          },
                          orderBy: {
                            receiptDate: 'desc', // Sort by createdAt in descending order (latest first)
                          },
                          take: threshold,
                        })) as Receipt[];

                        if (receipts.length && receipts.length >= threshold) {
                          receipts.reverse();
                          const newFraudCase = await prismaByCompany(
                            companyId
                          ).fraudcase.create({
                            data: {
                              setting: { ...fraudDetectionConfig },
                              type: fraudDetectionConfig.type,
                              firstHappenedDate: new Date(targetReceipt.createdAt),
                              lastHappenedDate: new Date(targetReceipt.createdAt),
                              lastScannedDate: new Date(),
                              comUserId: companyUser.id,
                              companyId,
                              projectId: companyUser.registeredFromProjectId!,
                              status: 'ACTIVE' as FraudCaseStatus,
                            },
                          });

                          if (newFraudCase) {
                            // create fraudcase history
                            for (const receipt of receipts) {
                              await prismaByCompany(companyId).fraudCaseHistory.create({
                                data: {
                                  value: receipt.amount.toString(),
                                  source: 'RECEIPT',
                                  sourceId: receipt.id,
                                  comUserId: companyUser.id,
                                  projectId: companyUser.registeredFromProjectId!,
                                  fraudCaseId: newFraudCase.id,
                                  companyId,
                                },
                              });
                            }
                          }

                          if (autoSuspend && companyUser.status === 'ACTIVE') {
                            // create user status update activity
                            await prismaByCompany(companyId).activity.create({
                              data: {
                                activity: 'SYSTEM_UPDATE_USER_STATUS_TO_SUSPENDED',
                                metadata: {
                                  updatedBy: 'SYSTEM',
                                  detectedFrom: 'FRAUD_DETECTION',
                                  type,
                                  fraudcaseConfig: fraudDetectionConfig,
                                },
                                comUserId,
                                companyId,
                                projectId: companyUser.registeredFromProjectId!,
                              },
                            });
                            // update user to SUS
                            await prismaByCompany(companyId).companyUser.update({
                              where: {
                                id: companyUser.id,
                                companyId,
                              },
                              data: {
                                status: 'SUSPENDED' as UserStatus,
                              },
                            });
                          }
                        }
                      }
                    }
                  }
                  break;
                // if type is high accumulated receipt amount
                case 'HIGH_ACCUMULATED_RECEIPT_AMOUNT':
                  {
                    const maxAmount = fraudDetectionConfig.amount;
                    if (maxAmount) {
                      // check current approved receipt
                      const targetReceipt = (await prismaByCompany(
                        companyId
                      ).receipt.findUnique({
                        where: {
                          id: receiptId,
                          companyId,
                          comUserId,
                        },
                        select: {
                          id: true,
                          receiptDate: true,
                          createdAt: true,
                          amount: true,
                        },
                      })) as Receipt | null;

                      if (targetReceipt) {
                        // take all receipts in range
                        const receipts = (await prismaByCompany(
                          companyId
                        ).receipt.findMany({
                          where: {
                            companyId,
                            comUserId,
                            status: 'APPROVED',
                            receiptDate: {
                              gte: getCycleDate(
                                cycleQty,
                                cycleUnit,
                                'PAST',
                                targetReceipt.receiptDate
                              ),
                              lte: targetReceipt.receiptDate,
                            },
                          },
                          orderBy: {
                            receiptDate: 'desc', // Sort by createdAt in descending order (latest first)
                          },
                          take: threshold,
                        })) as Receipt[];

                        const totalAmountWithinCycle = receipts
                          .reverse()
                          .reduce((total, receipt) => total + Number(receipt.amount), 0);
                        if (Number(totalAmountWithinCycle) >= Number(maxAmount)) {
                          const newFraudCase = await prismaByCompany(
                            companyId
                          ).fraudcase.create({
                            data: {
                              setting: { ...fraudDetectionConfig },
                              type: fraudDetectionConfig.type,
                              firstHappenedDate: new Date(targetReceipt.createdAt),
                              lastHappenedDate: new Date(targetReceipt.createdAt),
                              lastScannedDate: new Date(),
                              comUserId: companyUser.id,
                              companyId,
                              projectId: companyUser.registeredFromProjectId!,
                              status: 'ACTIVE' as FraudCaseStatus,
                            },
                          });

                          if (newFraudCase) {
                            // create fraudcase history
                            for (const receipt of receipts) {
                              await prismaByCompany(companyId).fraudCaseHistory.create({
                                data: {
                                  value: receipt.amount.toString(),
                                  source: 'RECEIPT',
                                  sourceId: receipt.id,
                                  comUserId: companyUser.id,
                                  projectId: companyUser.registeredFromProjectId!,
                                  fraudCaseId: newFraudCase.id,
                                  companyId,
                                },
                              });
                            }
                          }

                          if (autoSuspend && companyUser.status === 'ACTIVE') {
                            // create user status update activity
                            await prismaByCompany(companyId).activity.create({
                              data: {
                                activity: 'SYSTEM_UPDATE_USER_STATUS_TO_SUSPENDED',
                                metadata: {
                                  updatedBy: 'SYSTEM',
                                  detectedFrom: 'FRAUD_DETECTION',
                                  type,
                                  fraudcaseConfig: fraudDetectionConfig,
                                },
                                comUserId,
                                companyId,
                                projectId: companyUser.registeredFromProjectId!,
                              },
                            });

                            // update user to SUS
                            await prismaByCompany(companyId).companyUser.update({
                              where: {
                                id: companyUser.id,
                                companyId,
                              },
                              data: {
                                status: 'SUSPENDED' as UserStatus,
                              },
                            });
                          }
                        }
                      }
                    }
                  }
                  break;

                // if type is repeated purchase on same location and same amount by same user
                case 'REPEATED_PURCHASE_ON_SAME_LOCATION_BY_SAME_USER':
                  {
                    // check current approved receipt
                    const targetReceipt = (await prismaByCompany(
                      companyId
                    ).receipt.findUnique({
                      where: {
                        id: receiptId,
                        companyId,
                        comUserId,
                        retailerId: {
                          not: null,
                        },
                      },
                      select: {
                        id: true,
                        receiptDate: true,
                        createdAt: true,
                        retailerId: true,
                        amount: true,
                      },
                    })) as Receipt | null;

                    if (targetReceipt && targetReceipt.retailerId) {
                      // take all receipts in range
                      const receipts = (await prismaByCompany(companyId).receipt.findMany(
                        {
                          where: {
                            companyId,
                            comUserId,
                            status: 'APPROVED',
                            retailerId: targetReceipt.retailerId, // same retailer id
                            amount: new Decimal(targetReceipt.amount.toString()), // same amount
                            receiptDate: {
                              ...(getCycleDate(
                                cycleQty,
                                cycleUnit,
                                'PAST',
                                targetReceipt.receiptDate
                              ) && {
                                gte: getCycleDate(
                                  cycleQty,
                                  cycleUnit,
                                  'PAST',
                                  targetReceipt.receiptDate
                                ),
                              }),
                              lte: targetReceipt.receiptDate,
                            },
                          },
                          orderBy: {
                            receiptDate: 'desc', // Sort by createdAt in descending order (latest first)
                          },
                          take: threshold,
                        }
                      )) as Receipt[];

                      if (receipts.length && receipts.length >= threshold) {
                        const newFraudCase = await prismaByCompany(
                          companyId
                        ).fraudcase.create({
                          data: {
                            setting: { ...fraudDetectionConfig },
                            type: fraudDetectionConfig.type,
                            firstHappenedDate: new Date(targetReceipt.createdAt),
                            lastHappenedDate: new Date(targetReceipt.createdAt),
                            lastScannedDate: new Date(),
                            comUserId: companyUser.id,
                            companyId,
                            projectId: companyUser.registeredFromProjectId!,
                            status: 'ACTIVE' as FraudCaseStatus,
                          },
                        });

                        if (newFraudCase) {
                          for (const receipt of receipts.reverse()) {
                            // create fraudcase history
                            await prismaByCompany(companyId).fraudCaseHistory.create({
                              data: {
                                value: `RetailerID: ${receipt.retailerId}, Amount: ${receipt.amount}`,
                                source: 'RECEIPT',
                                sourceId: receipt.id,
                                comUserId: companyUser.id,
                                projectId: companyUser.registeredFromProjectId!,
                                fraudCaseId: newFraudCase.id,
                                companyId,
                              },
                            });
                          }
                        }

                        if (autoSuspend && companyUser.status === 'ACTIVE') {
                          // create user status update activity
                          await prismaByCompany(companyId).activity.create({
                            data: {
                              activity: 'SYSTEM_UPDATE_USER_STATUS_TO_SUSPENDED',
                              metadata: {
                                updatedBy: 'SYSTEM',
                                detectedFrom: 'FRAUD_DETECTION',
                                type,
                                fraudcaseConfig: fraudDetectionConfig,
                              },
                              comUserId,
                              companyId,
                              projectId: companyUser.registeredFromProjectId!,
                            },
                          });

                          // update user to SUS
                          await prismaByCompany(companyId).companyUser.update({
                            where: {
                              id: companyUser.id,
                              companyId,
                            },
                            data: {
                              status: 'SUSPENDED' as UserStatus,
                            },
                          });
                        }
                      }
                    }
                  }
                  break;

                default:
                  break;
              }
            }
          }
        }
      }
      return;
    } catch (error) {
      console.error('Fraud detection internal error:', error);
      return;
    }
  }
}

export default new FraudDetectionService();
