import type { UserRole } from '@prisma/client';
import type { Decimal } from '@prisma/client/runtime/library';

declare global {
  enum RewardTriggerSource {
    CAMPAIGN = 'CAMPAIGN',
    MISSION = 'MISSION',
    REFERRAL = 'REFERRAL',
  }

  enum ReferralPersonType {
    REFERRER = 'REFERRER',
    REFEREE = 'REFEREE',
  }

  enum PERIOD {
    DAY = 'DAY',
    WEEK = 'WEEK',
    MONTH = 'MONTH',
    YEAR = 'YEAR',
    LIFETIME = 'LIFETIME',
  }

  // if BY_1_LEVEL, up/downgrade tier by 1 level
  // if BASED_ON_WALLET, up/downgrade tier by their Wallet Points
  enum TierGradeType {
    BASED_ON_WALLET = 'BASED_ON_WALLET',
    BY_1_LEVEL = 'BY_1_LEVEL',
  }

  // if ALL_POINT, reset all points
  // if PREVIOUS_CYCLE, reset points earned in the previous cycle, remain the point earned in the current cycle
  /* enum TierWalletResetType {
    ALL = 'ALL',
    PREVIOUS_CYCLE = 'PREVIOUS_CYCLE'
  } */

  /* enum TierUpgradeStep {
    ACCUMULATE = 'ACCUMULATE', // remain the last cycle points
    REACCUMULATE = 'REACCUMULATE' // reset last cycle points, and re-accumulate points again
  } */

  enum TierDowngradeStep {
    BY_1_LEVEL = 'BY_1_LEVEL',
    BY_WALLET_UNIT = 'BY_WALLET_UNIT',
  }
  enum ZerorizeMethod {
    BY_LAST_EARNING = 'BY_LAST_EARNING',
    BY_CALENDER_YEAR = 'BY_CALENDER_YEAR',
  }

  enum ResetBaseType {
    REGISTER_DATE = 'REGISTER_DATE',
    LAST_TIER_UPDATE = 'LAST_TIER_UPDATE',
  }

  enum CallOpenAIOn {
    IMAGE_UPLOAD = 'IMAGE_UPLOAD',
    CREATE_ENTRY = 'CREATE_ENTRY',
    SCHEDULER = 'SCHEDULER',
  }

  enum ReserveRewardTo {
    SCANCODE_ENTRY = 'SCANCODE_ENTRY',
    COMPANY_USER = 'COMPANY_USER',
  }

  enum FraudcaseType {
    SAME_LOCATION_BY_SAME_USER,
    FREQUENT_CHANGE_DETAILS,
    HIGH_SKU_UNIT_PRICE,
    HIGH_RECEIPT_AMOUNT,
  }

  enum AllocationTargets {
    SKU_QTY = 'SKY_QTY',
    RECEIPT_QTY = 'RECEIPT_QTY',
    RECEIPT_SALES = 'RECEIPT_SALES',
    CAMPAIGN_ENTRY = 'CAMPAIGN_ENTRY',
  }

  namespace PrismaJson {
    type CampaignConfigType = {
      maxEntry: number; // lifetime if entire campaign if entryCycleUnit is null
      entryCycleUnit: PERIOD;
      entryCycleQty: number;
      minPricePerEntry: number;
      totalClaimableRewardQty: number; // for RECEIPT_MULTI_REWARD
      totalClaimableWalletQty: number; // for wallet reward in a campaign with a threshold
      allowEntryOnExceedClaimable: boolean;
      pointRewardConfig?: PointRewardAccumulator[];
      isExcludeBonusPointsfromMaxCap: boolean;
      pointBrandBased?: PointBrandBased[];
      pointRoundingType: 'UP' | 'DOWN'; // default is UP
      allowResubmit: boolean; // allow user to resubmit receipt
      rewardOptionRules: RewardOptionRule[];
      notification: campaignNotifConfig; // campaign notification config
      randomOptionalRewards?: boolean; // for receipt with random rewards type of campaign
      validateSkusAndBrand?: boolean; // check validity of the campaign base on skus and brands
      validateReceiptUploadDate?: boolean;
      receiptConfig?: ReceiptConfigType;
      haveCampaignWrapper?: boolean; // if campaign has a wrapper
      tierBasedReward?: TierBasedReward[];
      missionConfig?: CampaignConfigMissionConfig;
      missionCampaignIds?: MissonCampaignSequence[] | string[];
      channels?: string[];
      validateByChannels?: boolean;
      openai?: {
        // call OpenAI API
        apiKey?: string; // API key if any
        callOn?: CallOpenAIOn; // call on what occasion
        onValidate?: boolean; // call OpenAI API on receipt validation (for finetuning? somehow)
        autoValidate?: boolean; // auto validate the receipt
        participatingSkus?: string[]; // participating SKU IDs
        // additionalPrompt?: string; // additional details to add to default prompt
        model?: string; // chatGPT model eg: gpt-4o
        // maybe setting to turn on / off which prompt to send to API eg: state: (true|false)
      };
    };
    type TierBasedReward = {
      rewardId: string;
      minReceiptAmount?: Decimal;
    };
    type MissonCampaignSequence = {
      campaignIds: string[];
      validationType: 'EITHER_ONE' | 'COMPLETE_ALL';
      sequence: number;
      key: string;
      name: string;
    };
    type PointRewardAccumulator = {
      basedOn: 'AMOUNT' | 'QTY';
      value: number;
      pointAccumulator: number; // default is 1
      skuIds?: string[];
      startDate?: Date;
      endDate?: Date;
      channels?: string[];
      brandIds?: string[];
    };

    type PointBrandBased = {
      skuIds?: string[];
      brandIds?: string[];
      points: number;
      pointAccumulator: number; // default is 1
    };

    type CampaignConfig = {
      maxEntry: number;
      missionConfig?: CampaignConfigMissionConfig;
    };

    type CampaignConfigMissionConfig = {
      cron?: boolean;
      uploadReceipt?: MissionConfigUploadReceipt;
      walletCollection?: MissionConfigWalletCollection;
    };

    type MissionConfigUploadReceipt = {
      campaignIds?: string[];
      brandIds?: string[];
      skuIds?: string[];
      condition: MissionConfigUploadReceiptCondition; // should be validation
      filterRange: MissionConfigUploadReceiptFilterRange;
    };

    type MissionConfigWalletCollection = {
      entryCycleUnit: PERIOD;
      threshold: number;
    };

    type ReceiptConfig = {
      brandIds?: string[];
      skuIds?: string[];
      minPrice?: number;
      minQtyByBrandSku?: MinQtyByBrandSku[];
      minValidDays?: number;
    };

    type MinQtyByBrandSku = {
      brandIds?: string[];
      skuIds?: string[];
      minQty: number;
    };

    type MissionConfigUploadReceiptCondition = {
      excludeRedeemedReceipt: boolean; // DEFAULT: true
      perType: 'RECEIPT' | 'SKU';
      validateType: 'SALE' | 'QTY';
      validateAmount: number;
      // need to config to check top layer by checking receipt's retailers
      validateRetailer: boolean;
    };
    // Removed duplicate definition of TierBasedReward. The type is already defined earlier in the file.
    type ReceiptConfigType = {
      skuIds: string[];
    };

    type MissonCampaignSequence = {
      campaignIds: string[];
      validationType: 'EITHER_ONE' | 'COMPLETE_ALL';
      sequence: number;
      key: string;
      name: string;
    };

    type campaignNotifConfig = {
      /* sms: boolean
      email: boolean
      pushNotification: boolean */
      approvedMsgUrl?: string;
      rejectedMsgUrl?: string;
      sendRewardedVoucherSMS?: boolean;
    };

    type RewardOptionRule = {
      rewardId: string;
      probability?: number | string;
      minReceiptAmount?: Decimal;
      maxReceiptAmount?: Decimal;
    };

    type TierConfigType = {
      resetCyclePeriod: PERIOD; // resetType: TierResetType
      resetCycleQty: number;
      upgradeStep: TierGradeType;
      recalculateTotalUnitEarnedLastCycle: boolean; // upgrade calculation
      downgradeStep: TierDowngradeStep; // by 1 level or by wallet unit
      zerorizeWalletUnit: boolean; // reset all wallet points
      zerorizeMethod: ZerorizeMethod;
      zerorizeDate: string; // use only for BY_CALENDER_YEAR Method
      zerorizeCyclePeriod: PERIOD;
      zerorizeCycleQty: number;
      resetBaseDateType: ResetBaseType;
      // resetTierWalletType: TierWalletResetType; // all tier points, or just the points earned in the current cycle
    };

    type RegisterSource = {
      channel?: string;
      referralCode?: string;
      utm_source?: string;
      utm_content?: string;
      utm_campaign?: string;
      utm_medium?: string;
      utm_term?: string;
      fromUserRole?: UserRole;
      fromUserId?: string;
      fromRetailerId?: string; // if fromUserRole is a RETAILER
      firstPurchase?: boolean; // if user completed a purchase
      marketing?: {
        SMS: boolean;
        EMAIL: boolean;
        WHATSAPP: boolean;
      };
    };
    type FraudCaseSetting = {
      type: FraudcaseType;
      threshold: number;
      target: string;
      cycleUnit: PERIOD;
      cycleQty: number;
    };

    type ReferralConfig = {
      triggerCondition: string; // 'RECEIPT', 'SIGN_UP'
      minAmount: Decimal;
      refererRewardId: string;
      refereeRewardId: string;
      isActive: boolean;
      startAt: Date;
      codeFormatConfig?: {
        prefix?: string;
        length?: number;
        useLetters?: boolean;
        useNumbers?: boolean;
        useSymbols?: boolean;
      };
    };

    type ReferralEntryLog = {
      timestamp: number;
      message: string;
      receiptId?: string;
    };

    type ReceiptItem = {
      quantity: number;
      price: Decimal;
      skuId: string;
      id: string; // sku id
    };

    type ConfigNoti = {
      sms: ConfigNotiSMS;
      name: string;
      smtp: ConfigNotiSMTP;
    };

    type ConfigNotiSMS = {
      url: string;
      provider: string;
      credentials: ConfigNotiSMSCredentials;
    };

    type ConfigNotiSMSCredentials = {
      // FOR Etracker
      users?: ConfigNotiSMSCredentialsUser[];

      // FOR smshubs
      email?: string;
      key?: string;
      appsecret?: string;
      appid?: string;
    };

    type ConfigNotiSMSCredentialsUser = {
      servid: string;
      password: string;
      username: string;
      campaignIds: string[];
      customName?: string;
    };

    type ConfigNotiSMTP = {
      from: string;
      host: string;
      pass: string;
      port: string;
      user: string;
    };

    type ProjectConfigType = {
      openai: any;
      webhook: {
        events: eventSetting[];
        secret: string;
      };
      sessionExpiryTime: number;
    };

    type eventSetting = {
      name: string;
      endpoint: string;
      parameters: string[];
    };
    type MissionConfigUploadReceiptFilterRange = {
      key?: string;
      type:
        | 'USER_REGISTER_SOURCE_DATE'
        | 'RECEIPT_UPLOAD_DATE_WITHIN'
        | 'RECEIPT_DATE_WITHIN';
      value: number | string;
      operator?: 'lte' | 'gte';
    };
  }
}
