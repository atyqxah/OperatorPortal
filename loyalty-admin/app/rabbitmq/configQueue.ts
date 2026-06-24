import { getNameWithEnvironment } from './utils';

export default {
  queue: {
    processComUserTierUpgradeQ: getNameWithEnvironment('PROCESS_COM_USER_TIER_UPGRADE_Q'),
    processCampaignRewardQ: getNameWithEnvironment('PROCESS_CAMPAIGN_REWARD_Q'),
    processCampaignRewardTokenQ: getNameWithEnvironment(
      'PROCESS_CAMPAIGN_REWARD_TOKEN_Q'
    ),
    processOrderRewardQ: getNameWithEnvironment('PROCESS_ORDER_REWARD_Q'),
    processReferralQ: getNameWithEnvironment('PROCESS_REFERRAL_Q'),
    processShopItemRewardQ: getNameWithEnvironment('PROCESS_SHOP_ITEM_REWARD_Q'),
    notifyQ: getNameWithEnvironment('NOTIFY_Q'),
    processAllCampaignWrapperAutoRewardsToComUserQ: getNameWithEnvironment(
      'PROCESS_ALL_CAMPAIGN_WRAPPER_AUTO_REWARDS_TO_COM_USER_Q'
    ),
    processCampaignWrapperAutoRewardsToComUserQ: getNameWithEnvironment(
      'PROCESS_CAMPAIGN_WRAPPER_AUTO_REWARDS_TO_COM_USER_Q'
    ),
  },
  rpcQueue: {
    default: getNameWithEnvironment('RPC_QUEUE_DRIVE'),
  },
  operationKey: {
    processCampaignReward: getNameWithEnvironment('processCampaignReward'),
    processReferral: getNameWithEnvironment('processReferral'),
    rejectEntry: getNameWithEnvironment('rejectEntryReleaseReward'),
    processReassignReward: getNameWithEnvironment('processReassignReward'),
    processCampaignRewardToken: getNameWithEnvironment('processCampaignRewardToken'),
  },
};
