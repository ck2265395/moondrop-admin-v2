import { useEffect, useMemo, useState } from 'react';
import type { CSSProperties } from 'react';
import { Modal, Select, Spin, Tag, TreeSelect, message } from 'antd';
import { useRequest } from 'ahooks';
import {
  getAppResourceAll,
  getAppResourceAllRoot,
} from '@/services/modules/app-resource';
import type { GetAppResourceRes } from '@/services/modules/app-resource';
import { getOtaConfigAll } from '@/services/modules/ota-config';
import { getPchubFunctionModuleIndex } from '@/services/modules/pchub-function-module';
import { patchProductChip } from '@/services/modules/product';
import type { GetProductListRes } from '@/services/modules/product';
import { NULL_UUID } from '@/utils/data';
import { sortFlatChildrenByName } from '@/utils/utils';

interface ChipMigrateProps {
  product?: GetProductListRes;
  onClose: () => void;
  onSuccess: () => void;
}

interface TreeItem {
  uuid: string;
  parentUuid: string;
  name: string;
  title: string;
  value: string;
  disabled: boolean;
}

const buildTreeItems = (list: GetAppResourceRes[], chipUuid: string): TreeItem[] =>
  // 与 OTA 配置页保持一致：以 NULL_UUID 为根，根节点保持原序、其余同级按名称升序
  // 再排除芯片根节点：rc-tree-select 的 treeDataSimpleMode 只认 pId === rootPId 的节点为根，
  // 根节点自身 pId 为 NULL_UUID 会导致整棵树被丢弃
  sortFlatChildrenByName(list, NULL_UUID)
    .filter((item) => item.uuid !== chipUuid)
    .map((item) => ({
      uuid: item.uuid,
      parentUuid: item.parentUuid,
      name: item.name,
      title: item.name,
      value: item.uuid,
      disabled: false,
    }));

const productBarStyle: CSSProperties = { marginBottom: 12, fontSize: 13 };
const cardStyle: CSSProperties = {
  marginTop: 12,
  border: '1px solid #e8e8e8',
  borderRadius: 8,
  overflow: 'hidden',
};
const cardHeadStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  padding: '10px 14px',
  background: '#f0f5ff',
  borderLeft: '3px solid #1677ff',
};
const indexBadgeStyle: CSSProperties = {
  flex: '0 0 20px',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: 20,
  height: 20,
  borderRadius: '50%',
  background: '#1677ff',
  color: '#fff',
  fontSize: 12,
  fontWeight: 600,
};
const cardTitleStyle: CSSProperties = {
  fontSize: 15,
  fontWeight: 600,
  color: '#262626',
  lineHeight: '22px',
};
const versionTagStyle: CSSProperties = {
  padding: '0 8px',
  height: 20,
  lineHeight: '20px',
  borderRadius: 10,
  background: '#fff',
  border: '1px solid #d6e4ff',
  color: '#1677ff',
  fontSize: 12,
  fontVariantNumeric: 'tabular-nums',
};
const headHintStyle: CSSProperties = {
  marginLeft: 'auto',
  fontSize: 12,
  fontWeight: 400,
  color: '#8c8c8c',
};
const rowStyle: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: '1fr 1fr',
  borderTop: '1px solid #f0f0f0',
  alignItems: 'center',
};
const paneStyle: CSSProperties = { padding: '8px 14px', minWidth: 0 };
const rightPaneStyle: CSSProperties = {
  ...paneStyle,
  borderLeft: '1px solid #f0f0f0',
};
const subTitleStyle: CSSProperties = {
  padding: '6px 14px',
  fontSize: 12,
  fontWeight: 500,
  color: '#595959',
  background: '#f7f7f7',
  borderTop: '1px solid #f0f0f0',
  borderLeft: '3px solid #d9d9d9',
};
const cellLabelStyle: CSSProperties = { flex: '0 0 76px', color: '#8c8c8c', fontSize: 12 };
const cellStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  minWidth: 0,
};
const tagWrapStyle: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: 4,
  minWidth: 0,
  flex: 1,
};
const treeSelectStyle: CSSProperties = { width: '100%' };
const treeSelectBaseProps = {
  multiple: true,
  showArrow: true,
  treeDefaultExpandAll: true,
  treeNodeFilterProp: 'name',
};
const versionStyle = { marginLeft: 8, color: '#8c8c8c', fontWeight: 400, fontSize: 12 };
const emptyStyle = { color: '#bfbfbf', fontSize: 12 };
const hintStyle = { marginTop: 10, fontSize: 12, color: '#999' };

const ChipMigrate = ({ product, onClose, onSuccess }: ChipMigrateProps) => {
  const open = !!product;
  const [chipUuid, setChipUuid] = useState<string>();
  const [selection, setSelection] = useState<Record<string, string[]>>({});
  const [pchubSelection, setPchubSelection] = useState<
    Record<string, Record<string, string[]>>
  >({});
  const [submitting, setSubmitting] = useState(false);

  const { data: chips } = useRequest(getAppResourceAllRoot, { ready: open });
  const { data: configs, loading: configsLoading } = useRequest(
    async () => {
      if (!product?.uuid) {
        return [];
      }
      return getOtaConfigAll({ productUuid: product.uuid });
    },
    { ready: open, refreshDeps: [product?.uuid] },
  );
  const { data: currentResources } = useRequest(
    async () => {
      if (!product?.appResourceRootUuid) {
        return [];
      }
      return getAppResourceAll({ rootUuid: product.appResourceRootUuid });
    },
    { ready: open, refreshDeps: [product?.uuid] },
  );
  const { data: newResources, loading: newResourcesLoading } = useRequest(
    async () => {
      if (!chipUuid) {
        return [];
      }
      return getAppResourceAll({ rootUuid: chipUuid });
    },
    { ready: open, refreshDeps: [chipUuid] },
  );
  const { data: pchubModulePage } = useRequest(
    () => getPchubFunctionModuleIndex({ pageIndex: 1, pageSize: 999 }),
    { ready: open },
  );

  useEffect(() => {
    if (!open) {
      return;
    }
    setChipUuid(undefined);
    setSelection({});
    setPchubSelection({});
  }, [open, product?.uuid]);

  const currentNameMap = useMemo(
    () => new Map((currentResources ?? []).map((item) => [item.uuid, item.name])),
    [currentResources],
  );
  const pchubModuleNameMap = useMemo(
    () =>
      new Map(
        (pchubModulePage?.list ?? []).map((item) => [item.uuid, item.name?.['zh-CN'] ?? '']),
      ),
    [pchubModulePage],
  );
  const newChipTree = useMemo(
    () => buildTreeItems(newResources ?? [], chipUuid ?? ''),
    [newResources, chipUuid],
  );
  const chipOptions = useMemo(
    () =>
      (chips ?? [])
        .filter((item) => item.uuid !== product?.appResourceRootUuid)
        .map((item) => ({ label: item.name, value: item.uuid })),
    [chips, product?.appResourceRootUuid],
  );

  const handleChipChange = (value: string) => {
    setChipUuid(value);
    setSelection({});
    setPchubSelection({});
  };

  const handleSubmit = async () => {
    if (!product) {
      return;
    }
    if (!chipUuid) {
      message.warning('请选择新芯片');
      return;
    }
    const list = configs ?? [];
    const missing = list.filter(
      (config) => config.appResourceUuids?.length && !selection[config.uuid]?.length,
    );
    if (missing.length) {
      message.warning(`请为 ${missing.map((item) => item.name).join('、')} 重新选择功能配置`);
      return;
    }
    const missingPchub = list.filter((config) =>
      (config.pchubFunctionConfigs ?? []).some(
        (module) =>
          module.appResourceUuids?.length &&
          !pchubSelection[config.uuid]?.[module.moduleUuid]?.length,
      ),
    );
    if (missingPchub.length) {
      message.warning(
        `请为 ${missingPchub.map((item) => item.name).join('、')} 重新选择PCHUB功能配置`,
      );
      return;
    }
    setSubmitting(true);
    try {
      await patchProductChip(product.uuid, {
        appResourceRootUuid: chipUuid,
        configs: list.map((config) => ({
          uuid: config.uuid,
          appResourceUuids: selection[config.uuid] ?? [],
          ...(config.pchubFunctionConfigs
            ? {
                pchubFunctionConfigs: config.pchubFunctionConfigs.map((module) => ({
                  moduleUuid: module.moduleUuid,
                  appResourceUuids:
                    pchubSelection[config.uuid]?.[module.moduleUuid] ?? [],
                })),
              }
            : {}),
        })),
      });
      message.success('芯片修改成功');
      onSuccess();
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      width={1100}
      title="修改芯片"
      okText="确认修改"
      maskClosable={false}
      confirmLoading={submitting}
      onOk={handleSubmit}
      onCancel={onClose}
      destroyOnHidden
    >
      <Spin spinning={configsLoading}>
        <div style={productBarStyle}>
          产品：<b>{product?.name}</b>
          <span style={versionStyle}>{product?.model}</span>
        </div>
        <div style={cardStyle}>
          <div style={cardHeadStyle}>
            <span style={cardTitleStyle}>芯片</span>
            <span style={headHintStyle}>左侧为当前配置，右侧选择迁移后的配置</span>
          </div>
          <div style={rowStyle}>
            <div style={{ ...paneStyle, ...cellStyle }}>
              <span style={cellLabelStyle}>当前芯片</span>
              <b>{product?.appResourceRoot?.name || '未设置'}</b>
            </div>
            <div style={{ ...rightPaneStyle, ...cellStyle }}>
              <span style={cellLabelStyle}>新芯片</span>
              <Select
                style={{ flex: 1, minWidth: 0 }}
                placeholder="请选择新芯片"
                value={chipUuid}
                options={chipOptions}
                showSearch
                optionFilterProp="label"
                onChange={handleChipChange}
              />
            </div>
          </div>
        </div>
        <Spin spinning={newResourcesLoading}>
          {(configs ?? []).map((config, index) => (
            <div key={config.uuid} style={cardStyle}>
              <div style={cardHeadStyle}>
                <span style={indexBadgeStyle}>{index + 1}</span>
                <span style={cardTitleStyle}>{config.name}</span>
                <span style={versionTagStyle}>v{config.version}</span>
              </div>
              <div style={subTitleStyle}>功能配置</div>
              <div style={rowStyle}>
                <div style={{ ...paneStyle, ...tagWrapStyle }}>
                  {config.appResourceUuids?.length ? (
                    config.appResourceUuids.map((uuid) => (
                      <Tag key={uuid}>{currentNameMap.get(uuid) ?? '未知'}</Tag>
                    ))
                  ) : (
                    <span style={emptyStyle}>无</span>
                  )}
                </div>
                <div style={rightPaneStyle}>
                  <TreeSelect
                    {...treeSelectBaseProps}
                    style={treeSelectStyle}
                    disabled={!chipUuid}
                    placeholder={chipUuid ? '请选择功能配置' : '请先选择新芯片'}
                    treeData={newChipTree}
                    treeDataSimpleMode={{
                      id: 'uuid',
                      pId: 'parentUuid',
                      rootPId: chipUuid,
                    }}
                    value={selection[config.uuid]}
                    onChange={(value: string[]) =>
                      setSelection((prev) => ({ ...prev, [config.uuid]: value }))
                    }
                  />
                </div>
              </div>
              {(config.pchubFunctionConfigs ?? []).length > 0 && (
                <>
                  <div style={subTitleStyle}>PCHUB 功能配置</div>
                  {(config.pchubFunctionConfigs ?? []).map((module) => (
                    <div key={module.moduleUuid} style={rowStyle}>
                      <div style={{ ...paneStyle, ...cellStyle }}>
                        <span style={cellLabelStyle}>
                          {pchubModuleNameMap.get(module.moduleUuid) || module.moduleUuid}
                        </span>
                        <div style={tagWrapStyle}>
                          {module.appResourceUuids.length ? (
                            module.appResourceUuids.map((uuid) => (
                              <Tag key={uuid}>{currentNameMap.get(uuid) ?? '未知'}</Tag>
                            ))
                          ) : (
                            <span style={emptyStyle}>无</span>
                          )}
                        </div>
                      </div>
                      <div style={rightPaneStyle}>
                        <TreeSelect
                          {...treeSelectBaseProps}
                          style={treeSelectStyle}
                          disabled={!chipUuid}
                          placeholder={
                            chipUuid
                              ? `请选择${
                                  pchubModuleNameMap.get(module.moduleUuid) || 'PCHUB'
                                }功能配置`
                              : '请先选择新芯片'
                          }
                          treeData={newChipTree}
                          treeDataSimpleMode={{
                            id: 'uuid',
                            pId: 'parentUuid',
                            rootPId: chipUuid,
                          }}
                          value={pchubSelection[config.uuid]?.[module.moduleUuid]}
                          onChange={(value: string[]) =>
                            setPchubSelection((prev) => ({
                              ...prev,
                              [config.uuid]: {
                                ...prev[config.uuid],
                                [module.moduleUuid]: value,
                              },
                            }))
                          }
                        />
                      </div>
                    </div>
                  ))}
                </>
              )}
            </div>
          ))}
        </Spin>
        {!configs?.length && <div style={hintStyle}>该产品暂无可迁移的 OTA 版本</div>}
      </Spin>
    </Modal>
  );
};

export default ChipMigrate;
