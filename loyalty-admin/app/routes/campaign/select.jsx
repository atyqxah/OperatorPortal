import { useEffect, useState } from 'react';

import { LoadingOutlined, SettingOutlined } from '@ant-design/icons';
import { CampaignType } from '@prisma/client';
import { json } from '@remix-run/node';
import {
  Link,
  useLoaderData,
  useNavigate,
  useNavigation,
  useOutletContext,
  useRevalidator,
} from '@remix-run/react';
import { Button, Empty, Select, Spin } from 'antd';

import { getCampaigns, updateCampaign } from '../../controller/campaign';
import { usePermissionRedirect } from '../../hooks/usePermissionRedirect';
import { getSession } from '../../session';
import { prismaByCompany } from '../../utils/db.server';
import { colorRender } from '../../utils/helpers';
import CampaignSettingsModal from './settings.config';

const { UserPermissionNames } = require('../../consts/permissions');

export const action = async ({ request }) => {
  const session = await getSession(request.headers.get('Cookie'));
  const companyId = session.get('companyId');
  const formData = await request.formData();
  const intent = formData.get('intent');

  if (intent === 'updateCampaignConfig') {
    const campaignId = formData.get('campaignId');
    const configData = formData.get('config');

    try {
      const currentCampaign = await prismaByCompany(companyId).campaign.findUnique({
        where: { id: campaignId },
        select: { config: true },
      });

      let existingConfig = {};
      if (currentCampaign?.config) {
        existingConfig =
          typeof currentCampaign.config === 'string'
            ? JSON.parse(currentCampaign.config)
            : currentCampaign.config;
      }

      const newConfig = JSON.parse(configData);
      const mergedConfig = { ...existingConfig, ...newConfig };

      await updateCampaign(companyId, campaignId, { config: mergedConfig });
      return json({ success: true });
    } catch (error) {
      console.error('Error updating campaign config:', error);
      return json({ success: false, error: error.message }, { status: 500 });
    }
  }

  return json({ success: false, error: 'Invalid intent' }, { status: 400 });
};

export const loader = async ({ request, params }) => {
  const session = await getSession(request.headers.get('Cookie'));
  const searchParams = new URL(request.url).searchParams;
  const campaignType = searchParams.get('type') || CampaignType.RECEIPT;
  const companyId = session.get('companyId');
  const filterStatus = searchParams.get('status') || 'active';

  const campaigns = await getCampaigns(companyId, campaignType, filterStatus);

  return json({
    data: campaigns,
    campaignType: campaignType,
    loader: false,
    companyId: companyId,
  });
};

export default function CampaignSelect() {
  const { permissions, companyId } = useOutletContext();
  const navigate = useNavigate();
  const navigation = useNavigation();
  const revalidator = useRevalidator();
  const { data: campaigns, campaignType, loader } = useLoaderData();

  const [loading, setLoading] = useState(true);
  const [settingsVisible, setSettingsVisible] = useState(false);
  const [selectedCampaign, setSelectedCampaign] = useState(null);
  const [showButton, setShowButton] = useState([]);
  const [showCard, setShowCard] = useState([]);
  const [canViewCampaignSetting, setCanViewCampaignSetting] = useState(false);

  const extractAllCampaignIdsFromPermissions = permissions => {
    if (!permissions || !permissions.length) return [];

    return permissions
      .filter(permission =>
        permission.includes(UserPermissionNames.CAN_VIEW_CAMPAIGN_BTN_)
      )
      .map(permission => {
        const prefix = UserPermissionNames.CAN_VIEW_CAMPAIGN_BTN_;
        const idPart = permission.substring(prefix.length);
        return idPart.replace(/_/g, '-');
      });
  };

  const extractViewCampaignIdsFromPermissions = permissions => {
    if (!permissions || !permissions.length) return [];

    return permissions
      .filter(permission =>
        permission.includes(UserPermissionNames.CAN_VIEW_CAMPAIGN_CARD_)
      )
      .map(permission => {
        const prefix = UserPermissionNames.CAN_VIEW_CAMPAIGN_CARD_;
        const idPart = permission.substring(prefix.length);
        return idPart.replace(/_/g, '-');
      });
  };

  useEffect(() => {
    if (permissions && permissions.length) {
      const extractedButtonIds = extractAllCampaignIdsFromPermissions(permissions);
      const extractedViewIds = extractViewCampaignIdsFromPermissions(permissions);
      setShowButton(extractedButtonIds);
      setShowCard(extractedViewIds);
    } else {
      setShowButton([]);
      setShowCard([]);
    }
  }, [permissions]);

  useEffect(() => {
    if (permissions && permissions.length) {
      const hasCampaignSettingPermission = permissions.includes(
        UserPermissionNames.CAN_VIEW_CAMPAIGN_SETTING
      );
      setCanViewCampaignSetting(hasCampaignSettingPermission);
    }
  }, [permissions]);
  useEffect(() => {
    setLoading(loader);
  }, [loader]);

  const hasRestrictedPermissions = () => {
    return (showButton && showButton.length > 0) || (showCard && showCard.length > 0);
  };

  const shouldShowCampaign = campaignId => {
    if (hasRestrictedPermissions()) {
      return showCard.includes(campaignId);
    }
    return true;
  };

  const shouldShowButton = campaignId => {
    if (hasRestrictedPermissions()) {
      return showButton.includes(campaignId);
    }
    return true;
  };

  usePermissionRedirect(permissions, UserPermissionNames.CAN_VIEW_CAMPAIGNS);

  const onChangeCampType = value => {
    navigate(`/campaign/select?type=${value}`);
  };

  const onChangeFilterCamp = value => {
    let filterStatus = '';
    if (value === '2') {
      filterStatus = 'active';
    } else if (value === '3') {
      filterStatus = 'inactive';
    } else {
      filterStatus = 'all';
    }
    navigate(`/campaign/select?type=${campaignType}&status=${filterStatus}`);
  };

  const handleSettings = campaign => {
    setSelectedCampaign(campaign);
    setSettingsVisible(true);
  };

  const handleSettingsClose = () => {
    setSettingsVisible(false);
    setSelectedCampaign(null);
    revalidator.revalidate();
  };

  const filterCampaigns = [
    { key: '2', label: 'Active Campaigns' },
    { key: '3', label: 'Inactive Campaigns' },
    { key: '1', label: 'All' },
  ];

  const visibleCampaigns = campaigns.filter(campaign => shouldShowCampaign(campaign.id));

  const today = new Date();

  return (
    <>
      {loading ? (
        <div className="loader-container">
          <Spin indicator={<LoadingOutlined spin />} size="large" />
          <span>Loading...</span>
        </div>
      ) : (
        <div className="pt-3 pb-4">
          <h3 className="text-center">Campaign List</h3>

          <div className="ms-4">
            <Select
              loading={loading}
              defaultValue={campaignType}
              className="width-200"
              onChange={onChangeCampType}
              options={Object.entries(CampaignType).map(([key, value]) => ({
                label: value,
                value: value,
              }))}
            />
            <Select
              loading={loading}
              defaultValue={filterCampaigns[0].key}
              className="width-200 ms-3"
              onChange={onChangeFilterCamp}
              options={filterCampaigns.map(({ key, label }) => ({
                label: label,
                value: key,
              }))}
            />
          </div>

          <div>
            {visibleCampaigns.length ? (
              <div className="campaign-card-box">
                {visibleCampaigns.map((campaign, index) => {
                  const actionLink = `/campaign/receipt/validation/${campaign.id}`;
                  const buttonLabel = 'Receipt Validation';
                  const isExpired = campaign.endAt && new Date(campaign.endAt) < today;

                  return (
                    <div
                      key={campaign.id || index}
                      className={`campaign-card ${colorRender()[index]}`}
                    >
                      <div className={isExpired ? 'campaign-inactive' : ''}>
                        <div className="d-flex justify-content-between">
                          <h5>{campaign.name}</h5>
                          {canViewCampaignSetting && (
                            <div
                              className={`cursor-pointer ${isExpired ? 'campaign-inactive' : ''}`}
                              onClick={() => handleSettings(campaign)}
                            >
                              <SettingOutlined />
                            </div>
                          )}
                        </div>
                        <p>{campaign.type}</p>
                        <p>{campaign.description}</p>

                        <div className="d-flex justify-content-between">
                          {campaign.startAt && (
                            <p>
                              Start: {new Date(campaign.startAt).toLocaleDateString()}
                            </p>
                          )}
                          {campaign.endAt && (
                            <p>End: {new Date(campaign.endAt).toLocaleDateString()}</p>
                          )}
                          {!campaign.startAt && !campaign.endAt && <p>Lifetime</p>}
                        </div>
                      </div>

                      {shouldShowButton(campaign.id) && (
                        <Link
                          prefetch="intent"
                          to={actionLink}
                          className="text-decoration-none"
                        >
                          <Button
                            loading={
                              navigation.state === 'loading' &&
                              navigation.location?.pathname === actionLink
                            }
                            className={isExpired ? 'campaign-inactive' : ''}
                          >
                            {buttonLabel}
                          </Button>
                        </Link>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <Empty />
            )}
          </div>

          {settingsVisible && selectedCampaign && (
            <CampaignSettingsModal
              key={selectedCampaign.id}
              visible={settingsVisible}
              onClose={handleSettingsClose}
              campaign={selectedCampaign}
              companyId={companyId}
            />
          )}
        </div>
      )}
    </>
  );
}
