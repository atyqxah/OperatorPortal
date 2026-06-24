import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {
  DeleteOutlined,
  HddOutlined,
  LoadingOutlined,
  MenuOutlined,
  PlusOutlined,
} from '@ant-design/icons';
import { useFetcher, useOutletContext } from '@remix-run/react';
import { Button, Dropdown, Form, Input, Modal, Spin, message } from 'antd';

import { UserPermissionNames } from '../../consts/permissions';
import { logActivity } from '../../utils/userActivity';

const FIELD_TYPES = [
  // { value: 'DATE_RANGE', label: 'Bonus Period' },
  { value: 'RECURRING_DAY', label: "Member's Day" },
  // { value: 'SPECIFIC_DAY', label: 'Special Event Day' },
];

const CampaignSettingsModal = ({ visible, onClose, campaign, companyId }) => {
  const fetcher = useFetcher();
  const [loading, setLoading] = useState(false);
  const [form] = Form.useForm();
  const [matchingConfigs, setMatchingConfigs] = useState({});
  const [happyHourConfigs, setHappyHourConfigs] = useState([]);
  const [nextHappyHourId, setNextHappyHourId] = useState(1);
  const [originalHappyHours, setOriginalHappyHours] = useState([]);

  const [draggingId, setDraggingId] = useState(null);
  const [dragOverId, setDragOverId] = useState(null);
  const dragItemRef = useRef();
  const [canDeleteHH, setCanDeleteHH] = useState(false);
  const [canEditMultiplier, setCanEditMultiplier] = useState(false);
  const [canAddHH, setCanAddHH] = useState(false);
  const { permissions } = useOutletContext();

  const [loadState, setLoadState] = useState({
    campaignId: null,
    isLoading: false,
    hasLoaded: false,
  });

  const permissionFlags = useMemo(() => {
    if (permissions && permissions.length) {
      return {
        canDeleteHH: permissions.includes(
          UserPermissionNames.CAN_EDIT_CAM_CONFIG_HH_DELETE
        ),
        canEditMultiplier: permissions.includes(
          UserPermissionNames.CAN_EDIT_CAM_CONFIG_HH_MULTIPLIER
        ),
        canAddHH: permissions.includes(UserPermissionNames.CAN_EDIT_CAM_CONFIG_HH_ADD),
      };
    }
    return {
      canDeleteHH: false,
      canEditMultiplier: false,
      canAddHH: false,
    };
  }, [permissions]);

  // Update permission states only when they change
  useEffect(() => {
    setCanDeleteHH(permissionFlags.canDeleteHH);
    setCanEditMultiplier(permissionFlags.canEditMultiplier);
    setCanAddHH(permissionFlags.canAddHH);
  }, [permissionFlags]);

  useEffect(() => {
    if (!visible) {
      if (loadState.campaignId !== null) {
        setLoadState({ campaignId: null, isLoading: false, hasLoaded: false });
        setHappyHourConfigs([]);
        setOriginalHappyHours([]);
        setMatchingConfigs({});
        setNextHappyHourId(1);
        setLoading(false);
      }
      return;
    }

    if (!campaign?.id || !companyId) return;
    const needsLoad = loadState.campaignId !== campaign.id && !loadState.isLoading;

    if (needsLoad) {
      setLoadState({
        campaignId: campaign.id,
        isLoading: true,
        hasLoaded: false,
      });
      setLoading(true);

      fetcher.load(`/campaign/receipt/validation/${campaign.id}`);
    }
  }, [visible, campaign?.id, companyId, loadState, fetcher]);

  const getCycleTypeLabel = useCallback(cycleType => {
    const fieldType = FIELD_TYPES.find(type => type.value === cycleType);
    return fieldType ? fieldType.label : cycleType;
  }, []);

  const generateActivityMessagesForChangedConfigs = useCallback(() => {
    if (!visible || !campaign?.id) {
      return [];
    }
    const messages = [];
    const currentConfigs = happyHourConfigs.map(({ id, ...cfg }) => {
      const formattedConfig = {
        cycleType: cfg.cycleType,
        multiplier: cfg.multiplier,
      };

      if (cfg.cycleType === 'DATE_RANGE') {
        formattedConfig.startAt = cfg.startAt;
        formattedConfig.endAt = cfg.endAt;
      } else if (cfg.cycleType === 'RECURRING_DAY') {
        formattedConfig.recurringDay = cfg.recurringDay;
        formattedConfig.startAt = cfg.startAt;
        formattedConfig.endAt = cfg.endAt;
      } else if (cfg.cycleType === 'SPECIFIC_DAY') {
        formattedConfig.date = cfg.date;
      }

      return formattedConfig;
    });

    // Check for new or updated configs
    currentConfigs.forEach((config, index) => {
      const configNumber = index + 1;
      const cycleTypeLabel = getCycleTypeLabel(config.cycleType);
      const originalConfig = originalHappyHours[index];

      const isNewConfig = !originalConfig;
      const isUpdatedConfig =
        originalConfig &&
        (originalConfig.cycleType !== config.cycleType ||
          originalConfig.multiplier !== config.multiplier ||
          originalConfig.recurringDay !== config.recurringDay ||
          originalConfig.startAt !== config.startAt ||
          originalConfig.endAt !== config.endAt ||
          originalConfig.date !== config.date);

      if (isNewConfig || isUpdatedConfig) {
        const actionWord = isNewConfig ? 'Added' : 'Updated';

        if (config.cycleType === 'RECURRING_DAY') {
          const startDate = config.startAt
            ? new Date(config.startAt).toLocaleDateString('en-US', {
                month: '2-digit',
                day: '2-digit',
                year: 'numeric',
              })
            : '';
          const endDate = config.endAt
            ? new Date(config.endAt).toLocaleDateString('en-US', {
                month: '2-digit',
                day: '2-digit',
                year: 'numeric',
              })
            : '';

          const message = `${actionWord} ${cycleTypeLabel} #${configNumber}: Day ${config.recurringDay} (${startDate} - ${endDate})`;

          messages.push({
            message,
            metadata: {
              sourceId: campaign?.id,
              sourceType: 'Campaign Settings',
              campaignName: campaign?.name,
              configNumber,
              configType: config.cycleType,
              action: isNewConfig ? 'add_config' : 'update_config',
              configData: config,
            },
          });
        }
      }
    });

    // Check for deleted configs
    originalHappyHours.forEach((originalConfig, index) => {
      const configNumber = index + 1;
      const cycleTypeLabel = getCycleTypeLabel(originalConfig.cycleType);

      if (!currentConfigs[index] || currentConfigs.length <= index) {
        const message = `Removed ${cycleTypeLabel} #${configNumber} configuration`;

        messages.push({
          message,
          metadata: {
            sourceId: campaign?.id,
            sourceType: 'Campaign Settings',
            campaignName: campaign?.name,
            removedConfig: originalConfig,
            action: 'remove_config',
          },
        });
      }
    });

    return messages;
  }, [happyHourConfigs, originalHappyHours, getCycleTypeLabel, campaign, visible]);

  // Only handles fetcher state changes
  useEffect(() => {
    if (fetcher.state === 'idle' && fetcher.data !== undefined) {
      setLoadState(prev => ({
        ...prev,
        isLoading: false,
        hasLoaded: true,
      }));
      setLoading(false);

      if (fetcher.data?.success) {
        message.success(`${campaign?.name || 'Campaign'} config updated successfully`);

        const activityMessages = generateActivityMessagesForChangedConfigs();

        if (activityMessages.length > 0) {
          activityMessages.forEach(({ message: activityMessage, metadata }) => {
            logActivity(activityMessage, metadata);
          });
        }

        onClose();
      } else if (fetcher.data?.error) {
        const errorMessage = "Error: Member's Day update unsuccessful";
        message.error(`Error updating campaign config: ${fetcher.data.error}`);

        const errorMetadata = {
          sourceId: campaign?.id || 'unknown',
          sourceType: 'Campaign Settings',
          campaignName: campaign?.name || 'Unknown Campaign',
          error: fetcher.data.error,
        };

        logActivity(errorMessage, errorMetadata);
      } else {
        console.log('Unexpected fetcher.data structure:', fetcher.data);
      }
    }
  }, [
    fetcher.state,
    fetcher.data,
    campaign?.name,
    campaign?.id,
    onClose,
    generateActivityMessagesForChangedConfigs,
  ]);
  const isLoading = loadState.isLoading;

  const findMatchingConfigs = useCallback((campaignConfig, projectConfig) => {
    const matches = {};

    const compareObjects = (obj1, obj2, path = '') => {
      if (!obj1 || !obj2) return;

      Object.keys(obj1).forEach(key => {
        const currentPath = path ? `${path}.${key}` : key;
        const value1 = obj1[key];
        const value2 = obj2[key];

        if (obj2.hasOwnProperty(key)) {
          if (
            typeof value1 === 'object' &&
            typeof value2 === 'object' &&
            value1 !== null &&
            value2 !== null &&
            !Array.isArray(value1)
          ) {
            compareObjects(value1, value2, currentPath);
          } else if (value1 === value2) {
            matches[currentPath] = {
              value: value1,
              label:
                key.charAt(0).toUpperCase() + key.slice(1).replace(/([A-Z])/g, ' $1'),
              type: typeof value1,
              originalKey: key,
            };
          }
        }
      });
    };

    try {
      const parsedCampaignConfig =
        typeof campaignConfig === 'string' ? JSON.parse(campaignConfig) : campaignConfig;
      const parsedProjectConfig =
        typeof projectConfig === 'string' ? JSON.parse(projectConfig) : projectConfig;

      if (parsedCampaignConfig && parsedProjectConfig) {
        compareObjects(parsedCampaignConfig, parsedProjectConfig);
      }
    } catch (error) {
      console.error('Error parsing configs:', error);
    }

    return matches;
  }, []);

  useEffect(() => {
    if (!campaign?.id || !loadState.hasLoaded) return;

    // Process campaign config
    let campaignConfigExists = false;
    let projectConfigExists = false;

    try {
      const parsedCampaignConfig =
        typeof campaign.config === 'string'
          ? JSON.parse(campaign.config)
          : campaign.config;

      campaignConfigExists =
        parsedCampaignConfig && Object.keys(parsedCampaignConfig).length > 0;

      if (campaignConfigExists && parsedCampaignConfig.happyHour) {
        const existingHappyHours = parsedCampaignConfig.happyHour.map((hh, index) => ({
          id: `happyhour_${index + 1}`,
          ...hh,
        }));
        setHappyHourConfigs(existingHappyHours);
        setOriginalHappyHours([...parsedCampaignConfig.happyHour]);
        setNextHappyHourId(existingHappyHours.length + 1);
      } else {
        setHappyHourConfigs([]);
        setOriginalHappyHours([]);
        setNextHappyHourId(1);
      }
    } catch (error) {
      console.error('Error parsing campaign config:', error);
      setHappyHourConfigs([]);
      setOriginalHappyHours([]);
      setNextHappyHourId(1);
    }

    // Process project config for matching
    try {
      const parsedProjectConfig =
        typeof campaign.project?.config === 'string'
          ? JSON.parse(campaign.project.config)
          : campaign.project?.config;

      projectConfigExists =
        parsedProjectConfig && Object.keys(parsedProjectConfig).length > 0;

      if (campaignConfigExists && projectConfigExists) {
        const matches = findMatchingConfigs(campaign.config, campaign.project.config);
        setMatchingConfigs(matches);
      } else {
        setMatchingConfigs({});
      }
    } catch (error) {
      console.error('Error parsing project config:', error);
      setMatchingConfigs({});
    }
  }, [
    campaign?.id,
    campaign?.config,
    campaign?.project?.config,
    loadState.hasLoaded,
    findMatchingConfigs,
  ]);

  const handleDateChange = useCallback((configId, field, value, config) => {
    let updatedValue = value;

    if (field === 'startAt' && config.endAt) {
      const startDate = new Date(value);
      const endDate = new Date(config.endAt);
      if (startDate > endDate) {
        message.warning('Start date cannot be after end date');
        return;
      }
    } else if (field === 'endAt' && config.startAt) {
      const startDate = new Date(config.startAt);
      const endDate = new Date(value);
      if (endDate < startDate) {
        message.warning('End date cannot be before start date');
        return;
      }
    }

    updateHappyHourConfig(configId, { [field]: updatedValue });
  }, []);

  const getDateConstraints = useCallback((config, field) => {
    let min;
    let max;

    if (field === 'startAt') {
      max = config?.endAt ? config.endAt.split('T')[0] : undefined;
    } else if (field === 'endAt') {
      min = config?.startAt ? config.startAt.split('T')[0] : undefined;
    }

    return { min, max };
  }, []);

  const renderHappyHourConfigInput = (cfg, idx) => {
    const isDragging = draggingId === cfg.id;
    const isDragOver = dragOverId === cfg.id;

    return (
      <div
        key={cfg.id}
        style={{
          padding: '12px',
          marginBottom: '16px',
          backgroundColor: '#fff',
          border: isDragOver ? '2px dashed #1677ff' : '1px solid #e8e8e8',
          borderRadius: '12px',
          boxShadow: '0 2px 8px rgba(0,0,0,0.06)',
          transition: 'all 0.3s ease',
          opacity: isDragging ? 0.5 : 1,
        }}
        draggable
        onDragStart={e => handleDragStart(e, cfg.id)}
        onDragOver={e => handleDragOver(e, cfg.id)}
        onDrop={e => handleDrop(e, cfg.id)}
        onDragEnd={handleDragEnd}
      >
        {/* Header with drag handle and delete */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '16px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div
              style={{
                cursor: 'grab',
              }}
              title="Drag to reorder"
            >
              <MenuOutlined style={{ color: '#00000066', fontSize: '14px' }} />
            </div>
            <h4
              style={{
                margin: 0,
                fontSize: '16px',
                fontWeight: '600',
                color: '#262626',
              }}
            >
              {getCycleTypeLabel(cfg.cycleType)} #{idx + 1}
            </h4>
          </div>

          {canDeleteHH && (
            <Button
              type="text"
              icon={<DeleteOutlined />}
              onClick={() => removeHappyHourConfig(cfg.id)}
              style={{
                color: '#ff4d4f',
                border: '1px solid #ffccc7',
                borderRadius: '6px',
              }}
              size="small"
              title="Delete config"
            />
          )}
        </div>

        {/* Configuration Content */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Configuration Fields Based on Type */}
          <div
            style={{
              display: 'grid',
              gap: '16px',
              gridTemplateColumns:
                cfg.cycleType === 'RECURRING_DAY' ? '1fr 1fr 1fr 1fr' : '1fr 1fr 1fr',
            }}
          >
            {/* DATE_RANGE Configuration */}
            {cfg.cycleType === 'DATE_RANGE' && (
              <>
                <div>
                  <label
                    style={{
                      display: 'block',
                      marginBottom: '8px',
                      fontWeight: '400',
                      color: '#262626',
                    }}
                  >
                    Start Date <span style={{ color: '#ff4d4f' }}>*</span>
                  </label>
                  <Input
                    type="date"
                    value={cfg.startAt ? cfg.startAt.split('T')[0] : ''}
                    onChange={e =>
                      handleDateChange(cfg.id, 'startAt', e.target.value, cfg)
                    }
                    min={getDateConstraints(cfg, 'startAt').min}
                    max={getDateConstraints(cfg, 'startAt').max}
                    style={{
                      width: '100%',
                      borderColor:
                        !cfg.startAt || cfg.startAt.trim() === '' ? '#ff4d4f' : undefined,
                    }}
                    status={
                      !cfg.startAt || cfg.startAt.trim() === '' ? 'error' : undefined
                    }
                  />
                </div>

                <div>
                  <label
                    style={{
                      display: 'block',
                      marginBottom: '8px',
                      fontWeight: '400',
                      color: '#262626',
                    }}
                  >
                    End Date <span style={{ color: '#ff4d4f' }}>*</span>
                  </label>
                  <Input
                    type="date"
                    value={cfg.endAt ? cfg.endAt.split('T')[0] : ''}
                    onChange={e => handleDateChange(cfg.id, 'endAt', e.target.value, cfg)}
                    min={getDateConstraints(cfg, 'endAt').min}
                    max={getDateConstraints(cfg, 'endAt').max}
                    style={{
                      width: '100%',
                      borderColor:
                        !cfg.endAt || cfg.endAt.trim() === '' ? '#ff4d4f' : undefined,
                    }}
                    status={!cfg.endAt || cfg.endAt.trim() === '' ? 'error' : undefined}
                  />
                </div>
              </>
            )}

            {/* RECURRING_DAY Configuration */}
            {cfg.cycleType === 'RECURRING_DAY' && (
              <>
                <div>
                  <label
                    style={{
                      display: 'block',
                      marginBottom: '8px',
                      fontWeight: '400',
                      color: '#262626',
                    }}
                  >
                    Day of Month <span style={{ color: '#ff4d4f' }}>*</span>
                  </label>
                  <Input
                    type="number"
                    value={cfg.recurringDay}
                    onChange={e =>
                      updateHappyHourConfig(cfg.id, {
                        recurringDay: Number(e.target.value),
                      })
                    }
                    placeholder="15"
                    min={1}
                    max={31}
                    style={{
                      width: '100%',
                      borderColor:
                        !cfg.recurringDay ||
                        cfg.recurringDay === '' ||
                        cfg.recurringDay < 1 ||
                        cfg.recurringDay > 31
                          ? '#ff4d4f'
                          : undefined,
                    }}
                    status={
                      !cfg.recurringDay ||
                      cfg.recurringDay === '' ||
                      cfg.recurringDay < 1 ||
                      cfg.recurringDay > 31
                        ? 'error'
                        : undefined
                    }
                  />
                </div>

                <div>
                  <label
                    style={{
                      display: 'block',
                      marginBottom: '8px',
                      fontWeight: '400',
                      color: '#262626',
                    }}
                  >
                    Start Date <span style={{ color: '#ff4d4f' }}>*</span>
                  </label>
                  <Input
                    type="date"
                    value={cfg.startAt ? cfg.startAt.split('T')[0] : ''}
                    onChange={e =>
                      handleDateChange(cfg.id, 'startAt', e.target.value, cfg)
                    }
                    min={getDateConstraints(cfg, 'startAt').min}
                    max={getDateConstraints(cfg, 'startAt').max}
                    style={{
                      width: '100%',
                      borderColor:
                        !cfg.startAt || cfg.startAt.trim() === '' ? '#ff4d4f' : undefined,
                    }}
                    status={
                      !cfg.startAt || cfg.startAt.trim() === '' ? 'error' : undefined
                    }
                  />
                </div>

                <div>
                  <label
                    style={{
                      display: 'block',
                      marginBottom: '8px',
                      fontWeight: '400',
                      color: '#262626',
                    }}
                  >
                    End Date <span style={{ color: '#ff4d4f' }}>*</span>
                  </label>
                  <Input
                    type="date"
                    value={cfg.endAt ? cfg.endAt.split('T')[0] : ''}
                    onChange={e => handleDateChange(cfg.id, 'endAt', e.target.value, cfg)}
                    min={getDateConstraints(cfg, 'endAt').min}
                    max={getDateConstraints(cfg, 'endAt').max}
                    style={{
                      width: '100%',
                      borderColor:
                        !cfg.endAt || cfg.endAt.trim() === '' ? '#ff4d4f' : undefined,
                    }}
                    status={!cfg.endAt || cfg.endAt.trim() === '' ? 'error' : undefined}
                  />
                </div>
              </>
            )}

            {/* SPECIFIC_DAY Configuration */}
            {cfg.cycleType === 'SPECIFIC_DAY' && (
              <div>
                <label
                  style={{
                    display: 'block',
                    marginBottom: '8px',
                    fontWeight: '400',
                    color: '#262626',
                  }}
                >
                  Date <span style={{ color: '#ff4d4f' }}>*</span>
                </label>
                <Input
                  type="date"
                  value={cfg.date ? cfg.date.split('T')[0] : ''}
                  onChange={e => updateHappyHourConfig(cfg.id, { date: e.target.value })}
                  min={new Date().toISOString().split('T')[0]} // Cannot select past dates
                  style={{
                    width: '100%',
                    borderColor:
                      !cfg.date || cfg.date.trim() === '' ? '#ff4d4f' : undefined,
                  }}
                  status={!cfg.date || cfg.date.trim() === '' ? 'error' : undefined}
                />
              </div>
            )}

            {/* Multiplier Field */}
            <div>
              <label
                style={{
                  display: 'block',
                  marginBottom: '8px',
                  fontWeight: '400',
                  color: '#262626',
                }}
              >
                Reward Multiplier <span style={{ color: '#ff4d4f' }}>*</span>
              </label>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Input
                  type="number"
                  value={cfg.multiplier}
                  onChange={e =>
                    updateHappyHourConfig(cfg.id, {
                      multiplier: Number(e.target.value),
                    })
                  }
                  placeholder="1.5"
                  min={0}
                  step={0.1}
                  style={{
                    width: '80px',
                    borderColor:
                      !cfg.multiplier || cfg.multiplier === '' || cfg.multiplier <= 0
                        ? '#ff4d4f'
                        : undefined,
                  }}
                  status={
                    !cfg.multiplier || cfg.multiplier === '' || cfg.multiplier <= 0
                      ? 'error'
                      : undefined
                  }
                  disabled={!canEditMultiplier}
                />
                <span style={{ color: '#666', fontSize: '14px' }}>x</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  const addHappyHourConfig = useCallback(
    cycleType => {
      const newConfig = {
        id: `happyhour_${nextHappyHourId}`,
        cycleType: cycleType,
        startAt: '',
        endAt: '',
        recurringDay: '',
        date: '',
        multiplier: '',
      };

      setHappyHourConfigs(prev => [...prev, newConfig]);
      setNextHappyHourId(prev => prev + 1);
    },
    [nextHappyHourId]
  );

  const updateHappyHourConfig = useCallback((id, changes) => {
    setHappyHourConfigs(prev =>
      prev.map(cfg => (cfg.id === id ? { ...cfg, ...changes } : cfg))
    );
  }, []);

  const removeHappyHourConfig = useCallback(id => {
    setHappyHourConfigs(prev => prev.filter(cfg => cfg.id !== id));
  }, []);

  // Drag-and-drop handlers
  const handleDragStart = useCallback((e, id) => {
    setDraggingId(id);
    dragItemRef.current = id;
    e.dataTransfer.effectAllowed = 'move';
  }, []);

  const handleDragOver = useCallback((e, id) => {
    e.preventDefault();
    setDragOverId(id);
  }, []);

  const handleDrop = useCallback(
    (e, id) => {
      e.preventDefault();
      const draggingIndex = happyHourConfigs.findIndex(
        cfg => cfg.id === dragItemRef.current
      );
      const dropIndex = happyHourConfigs.findIndex(cfg => cfg.id === id);
      if (draggingIndex === -1 || dropIndex === -1 || draggingIndex === dropIndex) return;

      const newConfigs = [...happyHourConfigs];
      const [removed] = newConfigs.splice(draggingIndex, 1);
      newConfigs.splice(dropIndex, 0, removed);
      setHappyHourConfigs(newConfigs);
      setDraggingId(null);
      setDragOverId(null);
    },
    [happyHourConfigs]
  );

  const handleDragEnd = useCallback(() => {
    setDraggingId(null);
    setDragOverId(null);
    dragItemRef.current = null;
  }, []);

  const getDropdownMenuItems = useCallback(() => {
    return FIELD_TYPES.map(fieldType => ({
      key: fieldType.value,
      label: fieldType.label,
      onClick: () => addHappyHourConfig(fieldType.value),
    }));
  }, [addHappyHourConfig]);

  const validateHappyHourConfigs = useCallback(
    configs => {
      const errors = [];

      configs.forEach((cfg, index) => {
        const sectionNumber = index + 1;
        const cycleTypeLabel = getCycleTypeLabel(cfg.cycleType);
        let hasError = false;

        if (!cfg.multiplier || cfg.multiplier === '' || cfg.multiplier <= 0) {
          hasError = true;
        }

        if (cfg.cycleType === 'DATE_RANGE') {
          if (
            !cfg.startAt ||
            cfg.startAt.trim() === '' ||
            !cfg.endAt ||
            cfg.endAt.trim() === ''
          ) {
            hasError = true;
          } else {
            // Additional validation: check if start date is after end date
            const startDate = new Date(cfg.startAt);
            const endDate = new Date(cfg.endAt);
            if (startDate > endDate) {
              errors.push(
                `${cycleTypeLabel} #${sectionNumber}: Start date cannot be after end date`
              );
              hasError = true;
            }
          }
        } else if (cfg.cycleType === 'SPECIFIC_DAY') {
          if (!cfg.date || cfg.date.trim() === '') {
            hasError = true;
          }
        }

        if (hasError && !errors.some(error => error.includes(`#${sectionNumber}:`))) {
          errors.push(
            `${cycleTypeLabel} #${sectionNumber}: Please fill in all required fields`
          );
        }
      });

      return errors;
    },
    [getCycleTypeLabel]
  );

  const handleFormSubmit = useCallback(
    async values => {
      const validationErrors = validateHappyHourConfigs(happyHourConfigs);
      if (validationErrors.length > 0) {
        validationErrors.forEach(error => {
          message.error(error);
        });
        return;
      }

      let originalConfig = {};
      try {
        originalConfig =
          typeof campaign.config === 'string'
            ? JSON.parse(campaign.config)
            : campaign.config || {};
      } catch (e) {
        originalConfig = {};
      }

      let existingConfig = { ...originalConfig };

      existingConfig.happyHour = happyHourConfigs.map(({ id, ...cfg }) => {
        const formattedConfig = {
          cycleType: cfg.cycleType,
          multiplier: cfg.multiplier,
        };

        if (cfg.cycleType === 'DATE_RANGE') {
          formattedConfig.startAt = cfg.startAt;
          formattedConfig.endAt = cfg.endAt;
        } else if (cfg.cycleType === 'RECURRING_DAY') {
          formattedConfig.recurringDay = cfg.recurringDay;
          formattedConfig.startAt = cfg.startAt;
          formattedConfig.endAt = cfg.endAt;
        } else if (cfg.cycleType === 'SPECIFIC_DAY') {
          formattedConfig.date = cfg.date;
        }

        return formattedConfig;
      });

      const formData = new FormData();
      formData.append('intent', 'updateCampaignConfig');
      formData.append('campaignId', campaign.id);
      formData.append('config', JSON.stringify(existingConfig));

      try {
        fetcher.submit(formData, { method: 'post' });
      } catch (error) {
        const errorMessage = "Error: Member's Day update unsuccessful";
        const errorMetadata = {
          sourceId: campaign?.id || 'unknown',
          sourceType: 'Campaign Settings',
          campaignName: campaign?.name || 'Unknown Campaign',
          error: error.message || 'Submission failed',
        };

        logActivity(errorMessage, errorMetadata);
        message.error('Failed to submit form');
      }
    },
    [happyHourConfigs, validateHappyHourConfigs, campaign, fetcher]
  );

  const handleClose = useCallback(() => {
    form.resetFields();
    onClose();
  }, [form, onClose]);

  // Missing function from original code
  const renderMatchingConfigDisplay = (key, config) => {
    return (
      <div key={key} style={{ marginBottom: '8px' }}>
        <span style={{ fontWeight: '500' }}>{config.label}:</span>{' '}
        <span style={{ color: '#666' }}>{String(config.value)}</span>
      </div>
    );
  };

  if (!campaign) {
    return null;
  }

  const hasMatchingConfigs = Object.keys(matchingConfigs).length > 0;

  return (
    <Modal
      open={visible}
      onCancel={handleClose}
      onOk={() => form.submit()}
      okText="Save"
      cancelText="Cancel"
      width={800}
      title={`${campaign.name}`}
    >
      {isLoading ? (
        <div className="text-center p-4">
          <Spin indicator={<LoadingOutlined spin />} size="large" />
          <div className="mt-2">Loading...</div>
        </div>
      ) : (
        <div>
          <Form
            form={form}
            layout="vertical"
            onFinish={handleFormSubmit}
            className="space-y-4"
          >
            <div className="mb-4 gap-4">
              {canAddHH ||
                canDeleteHH ||
                (canEditMultiplier && (
                  <>
                    {/* Display Configuration */}
                    {hasMatchingConfigs && (
                      <div
                        style={{
                          padding: '16px',
                          backgroundColor: '#fafafa',
                          border: '1px solid #e8e8e8',
                          borderRadius: '8px',
                        }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                            fontSize: '16px',
                            fontWeight: '600',
                          }}
                        >
                          <HddOutlined />
                          Configuration
                        </div>
                        {Object.entries(matchingConfigs).map(([key, config]) =>
                          renderMatchingConfigDisplay(key, config)
                        )}
                      </div>
                    )}
                  </>
                ))}

              {/* Happy Hour Configs */}
              {happyHourConfigs.length > 0 && (
                <div className="space-y-3 my-3">
                  {happyHourConfigs.map((cfg, idx) =>
                    renderHappyHourConfigInput(cfg, idx)
                  )}
                </div>
              )}

              {canAddHH && (
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'center',
                    alignItems: 'center',
                    padding: '20px',
                    borderTop: '1px solid #e8e8e8',
                    marginTop: '20px',
                  }}
                >
                  <Dropdown
                    menu={{
                      items: getDropdownMenuItems(),
                    }}
                    placement="bottom"
                    trigger={['click']}
                  >
                    <Button
                      type="primary"
                      ghost
                      icon={<PlusOutlined />}
                      size="large"
                      style={{
                        width: '210px',
                        borderRadius: '8px',
                        padding: '6px',
                        height: 'auto',
                        fontSize: '14px',
                        fontWeight: '500',
                      }}
                    >
                      Add Fields
                    </Button>
                  </Dropdown>
                </div>
              )}
            </div>
          </Form>
        </div>
      )}
    </Modal>
  );
};

export default CampaignSettingsModal;
