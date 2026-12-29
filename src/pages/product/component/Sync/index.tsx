import type {
  ProductSyncCompareItem,
  ProductSyncOtaConfigItem,
  ProductSyncRelationItem,
} from '@/services/modules/product-sync';
import { postProductSyncCompare, postProductSyncPush } from '@/services/modules/product-sync';
import { SyncOutlined } from '@ant-design/icons';
import { Alert, Button, Card, Checkbox, Col, message, Modal, Row, Space, Spin, Table, Tag, Typography } from 'antd';
import type { Dispatch, SetStateAction } from 'react';
import { memo, useEffect, useState } from 'react';

const statusMeta = (
  peer: string,
): Record<ProductSyncCompareItem['peerStatus'], { label: string; color: string }> => ({
  missing: { label: `${peer}不存在，可同步`, color: 'green' },
  exists: { label: `${peer}已存在，可勾选同步配置`, color: 'orange' },
  model_conflict: { label: `${peer}存在同型号产品，可勾选同步配置`, color: 'red' },
});

const SectionTitle = ({ text }: { text: string }) => (
  <Typography.Title level={5} style={{ marginTop: 12, marginBottom: 4 }}>
    {text}
  </Typography.Title>
);

const diffTableColumns = (peer: string) => [
  { title: '字段', dataIndex: 'label', width: 140 },
  { title: '本端', dataIndex: 'local', ellipsis: true },
  { title: peer, dataIndex: 'peer', ellipsis: true },
];

/** 关联状态：已存在 / 推送时配置 / 跳过（附原因） */
const RelationTag = ({
  peer,
  peerExists,
  peerRelationExists,
  skipReason,
}: {
  peer: string;
  peerExists: boolean;
  peerRelationExists: boolean;
  skipReason?: string;
}) => {
  const meta = peerExists
    ? peerRelationExists
      ? { color: 'green', text: `${peer}已存在` }
      : { color: 'orange', text: `${peer}缺少关联，推送时配置` }
    : { color: 'red', text: skipReason ?? `${peer}缺失，关联跳过` };
  return <Tag color={meta.color}>{meta.text}</Tag>;
};

/** 关联列表：明确展示「本端产品 ←→ 关联产品」的方向 */
const RelationTable = ({
  peer,
  selfModel,
  relations,
}: {
  peer: string;
  selfModel: string;
  relations: ProductSyncRelationItem[];
}) => (
  <Table
    size="small"
    rowKey="uuid"
    pagination={false}
    dataSource={relations}
    columns={[
      { title: '本端产品', width: 120, render: () => <b>{selfModel}</b> },
      {
        title: '关联产品',
        dataIndex: 'model',
        render: (_, relation: ProductSyncRelationItem) => <span>{relation.model}</span>,
      },
      {
        title: `${peer}状态`,
        dataIndex: 'peerExists',
        width: 240,
        render: (_, relation: ProductSyncRelationItem) => (
          <RelationTag
            peer={peer}
            peerExists={relation.peerExists}
            peerRelationExists={relation.peerRelationExists}
            skipReason={relation.skipReason}
          />
        ),
      },
    ]}
  />
);

/** OTA/Dongle 配置列表：缺失写入、已存在列差异但跳过；已存在产品场景支持勾选缺失且功能就绪的配置 */
const OtaConfigTable = ({
  peer,
  configs,
  selectable,
  selectedUuids,
  onToggle,
}: {
  peer: string;
  configs: ProductSyncOtaConfigItem[];
  selectable?: boolean;
  selectedUuids?: string[];
  onToggle?: (uuid: string, checked: boolean) => void;
}) => (
  <Table
    size="small"
    rowKey="uuid"
    pagination={false}
    dataSource={configs}
    expandable={{
      rowExpandable: (r) => r.fieldDiffs.length > 0,
      expandedRowRender: (r) => (
        <Table
          size="small"
          rowKey="key"
          pagination={false}
          columns={diffTableColumns(peer)}
          dataSource={r.fieldDiffs}
        />
      ),
    }}
    columns={[
      ...(selectable
        ? [
            {
              title: '',
              width: 44,
              render: (_: unknown, r: ProductSyncOtaConfigItem) => (
                <Checkbox
                  checked={selectedUuids?.includes(r.uuid) ?? false}
                  disabled={r.peerStatus !== 'missing' || !r.syncable}
                  onChange={(e) => onToggle?.(r.uuid, e.target.checked)}
                />
              ),
            },
          ]
        : []),
      {
        title: '名称',
        dataIndex: 'name',
        render: (name: string) => <span style={{ wordBreak: 'break-word' }}>{name}</span>,
      },
      {
        title: '版本号',
        dataIndex: 'version',
        width: 280,
        render: (version: string, r: ProductSyncOtaConfigItem) => {
          if (r.peerStatus === 'exists') {
            return (
              <Space size={4} wrap>
                <span>{version}</span>
                <Tag>
                  {peer}已存在{r.fieldDiffs.length ? '（有差异）' : ''}
                </Tag>
              </Space>
            );
          }
          if (!r.syncable) {
            const missingText = [
              ...r.missingFunctions.map((f) => f.uri || f.name),
              ...r.missingModules.map((m) => `模块：${m.name}`),
            ].join('、');
            return (
              <div>
                <Space size={4} wrap={false}>
                  <span style={{ whiteSpace: 'nowrap' }}>{version}</span>
                  <Tag color="red" style={{ marginRight: 0, whiteSpace: 'nowrap' }}>
                    对端缺少功能配置
                  </Tag>
                </Space>
                <div
                  style={{
                    color: '#999',
                    fontSize: 12,
                    whiteSpace: 'normal',
                    wordBreak: 'break-all',
                  }}
                >
                  缺少：{missingText}
                </div>
              </div>
            );
          }
          return version;
        },
      },
    ]}
  />
);

/** 对端同名产品已有的配置列表（只读，用于左右对比） */
const PeerConfigTable = ({
  configs,
}: {
  configs: { uuid: string; name: string; version: string }[];
}) =>
  configs.length ? (
    <Table
      size="small"
      rowKey="uuid"
      pagination={false}
      dataSource={configs}
      columns={[
        {
          title: '名称',
          dataIndex: 'name',
          render: (name: string) => <span style={{ wordBreak: 'break-word' }}>{name}</span>,
        },
        { title: '版本号', dataIndex: 'version', width: 100 },
      ]}
    />
  ) : (
    <div style={{ color: '#999' }}>无</div>
  );

const CompareItemBlock = memo(
  ({
    item,
    peerName,
    selectedOtaUuids,
    selectedDongleUuids,
    onToggleOta,
    onToggleDongle,
  }: {
    item: ProductSyncCompareItem;
    peerName: string;
    selectedOtaUuids: string[];
    selectedDongleUuids: string[];
    onToggleOta: (uuid: string, checked: boolean) => void;
    onToggleDongle: (uuid: string, checked: boolean) => void;
  }) => {
    // 对端存在同名但uuid不同的芯片：产品跳过同步，卡片标红
    const chipConflict = item.peerStatus === 'missing' && item.chip.status === 'name_conflict';
    const meta = chipConflict
      ? { label: `${peerName}存在同名芯片，跳过同步`, color: 'red' }
      : statusMeta(peerName)[item.peerStatus];
    const isConfigOnlyMode = item.peerStatus === 'exists' || item.peerStatus === 'model_conflict';
    const [diffExpanded, setDiffExpanded] = useState(false);
    const renderProductFieldDiffs = () => {
      if (!item.productFieldDiffs.length) return null;
      return (
        <>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <SectionTitle text={`产品字段差异（本端 vs ${peerName}，仅展示不覆盖）`} />
            <Button type="link" size="small" onClick={() => setDiffExpanded((v) => !v)}>
              {diffExpanded ? '收起' : '展开'}
            </Button>
          </div>
          {diffExpanded && (
            <Table
              size="small"
              rowKey="key"
              pagination={false}
              columns={diffTableColumns(peerName)}
              dataSource={item.productFieldDiffs}
            />
          )}
        </>
      );
    };
    const renderLocalOtaTable = () =>
      item.otaConfigs.length ? (
        <OtaConfigTable
          peer={peerName}
          configs={item.otaConfigs}
          selectable={isConfigOnlyMode}
          selectedUuids={selectedOtaUuids}
          onToggle={onToggleOta}
        />
      ) : (
        <div style={{ color: '#999' }}>无</div>
      );
    const renderLocalDongleTable = () =>
      item.dongleConfigs.length ? (
        <OtaConfigTable
          peer={peerName}
          configs={item.dongleConfigs}
          selectable={isConfigOnlyMode}
          selectedUuids={selectedDongleUuids}
          onToggle={onToggleDongle}
        />
      ) : (
        <div style={{ color: '#999' }}>无</div>
      );
    const renderConfigTables = () => (
      <>
        <SectionTitle text="OTA配置" />
        {renderLocalOtaTable()}
        <SectionTitle text="Dongle配置" />
        {renderLocalDongleTable()}
      </>
    );
    return (
      <Card
        size="small"
        style={{ borderColor: meta.color }}
        styles={{ body: { paddingTop: 12 } }}
        title={
          <Space size={8} wrap>
            <b>{item.model}</b>
            <Tag color={meta.color}>{meta.label}</Tag>
          </Space>
        }
      >
        {item.warnings.map((warning) => (
          <Alert
            key={warning}
            type={item.peerStatus === 'missing' ? 'warning' : 'info'}
            showIcon
            message={warning}
            style={{ marginBottom: 4 }}
          />
        ))}

        {item.peerStatus === 'missing' && (
          <>
            <SectionTitle text="芯片" />
            <div>
              本端：<b>{item.chip.localName || '-'}</b>
              <br />
              {peerName}：
              {item.chip.status === 'match'
                ? item.chip.peerName || '-'
                : item.chip.status === 'missing'
                ? `缺失 ${
                    item.chip.missingAncestors.length
                  } 个节点（推送时自动补齐）：${item.chip.missingAncestors
                    .map((m) => m.name)
                    .join('、')}`
                : item.chip.status === 'name_conflict'
                ? `存在同名但uuid不同的芯片：${item.chip.nameConflicts
                    .map((c) => `${c.name}（对端uuid: ${c.peerUuid}）`)
                    .join('、')}，产品跳过同步`
                : '与本端不一致，跳过补齐'}
            </div>

            {!chipConflict && (
              <>
                <SectionTitle text="SKU（颜色版本）" />
                <div>
                  共 {item.sku.localCount} 个，推送时全量写入
                  {item.sku.codes.length > 0 && `：${item.sku.codes.join('、')}`}
                </div>

                {renderConfigTables()}

                <SectionTitle text="产品关联" />
                {item.productRelations.length ? (
                  <RelationTable
                    peer={peerName}
                    selfModel={item.model}
                    relations={item.productRelations}
                  />
                ) : (
                  <div style={{ color: '#999' }}>无</div>
                )}

                <SectionTitle text="OTA关联" />
                {item.otaRelations.length ? (
                  <RelationTable
                    peer={peerName}
                    selfModel={item.model}
                    relations={item.otaRelations}
                  />
                ) : (
                  <div style={{ color: '#999' }}>无</div>
                )}
              </>
            )}
          </>
        )}

        {isConfigOnlyMode && (
          <>
            <Row gutter={12}>
              <Col span={12}>
                <SectionTitle text="本端产品" />
                <div style={{ marginBottom: 4 }}>
                  型号：<b>{item.model}</b>
                  <br />
                  uuid：{item.uuid}
                </div>
              </Col>
              <Col span={12} style={{ borderLeft: '1px solid #f0f0f0', paddingLeft: 12 }}>
                <SectionTitle
                  text={
                    item.peerStatus === 'exists'
                      ? `${peerName}产品`
                      : `${peerName}同名产品`
                  }
                />
                <div style={{ marginBottom: 4 }}>
                  型号：<b>{item.peerProduct?.model || '-'}</b>
                  <br />
                  uuid：{item.peerProduct?.uuid || item.peerProductUuid || '-'}
                </div>
              </Col>
            </Row>
            {renderProductFieldDiffs()}
            <Row gutter={12}>
              <Col span={12}>
                <SectionTitle text="OTA配置" />
                {renderLocalOtaTable()}
              </Col>
              <Col span={12} style={{ borderLeft: '1px solid #f0f0f0', paddingLeft: 12 }}>
                <SectionTitle text="OTA配置" />
                <PeerConfigTable configs={item.peerOtaConfigs ?? []} />
              </Col>
            </Row>
            <Row gutter={12}>
              <Col span={12}>
                <SectionTitle text="Dongle配置" />
                {renderLocalDongleTable()}
              </Col>
              <Col span={12} style={{ borderLeft: '1px solid #f0f0f0', paddingLeft: 12 }}>
                <SectionTitle text="Dongle配置" />
                <PeerConfigTable configs={item.peerDongleConfigs ?? []} />
              </Col>
            </Row>
          </>
        )}
      </Card>
    );
  },
);

const Sync = ({
  uuids,
  onClose,
}: {
  uuids?: string[];
  onClose?: (needReload?: boolean) => void;
}) => {
  const [comparing, setComparing] = useState(false);
  const [pushing, setPushing] = useState(false);
  const [items, setItems] = useState<ProductSyncCompareItem[]>([]);
  const [peerConfigured, setPeerConfigured] = useState(true);
  const [peerName, setPeerName] = useState('对端');
  // 对端已存在产品时勾选同步的缺失 OTA / Dongle 配置，默认不选
  const [selectedOtaUuids, setSelectedOtaUuids] = useState<string[]>([]);
  const [selectedDongleUuids, setSelectedDongleUuids] = useState<string[]>([]);
  // 关闭动画期间保留内容，动画结束后再清空，避免关闭时重渲染卡顿
  const [innerUuids, setInnerUuids] = useState<string[]>();

  const toggleUuid = (
    setter: Dispatch<SetStateAction<string[]>>,
    uuid: string,
    checked: boolean,
  ) => {
    setter((prev) =>
      checked ? [...prev, uuid] : prev.filter((item) => item !== uuid),
    );
  };

  useEffect(() => {
    if (uuids?.length) setInnerUuids(uuids);
  }, [uuids]);

  const runCompare = (target?: string[]) => {
    const list = target ?? innerUuids;
    if (!list?.length) return;
    setItems([]);
    setSelectedOtaUuids([]);
    setSelectedDongleUuids([]);
    setComparing(true);
    postProductSyncCompare({ uuids: list })
      .then((res) => {
        setPeerConfigured(res.peerConfigured);
        setPeerName(res.peerName || '对端');
        setItems(res.items);
      })
      .catch(() => onClose?.())
      .finally(() => setComparing(false));
  };

  const runPush = () => {
    if (!innerUuids?.length) return;
    setPushing(true);
    postProductSyncPush({
      uuids: innerUuids,
      selectedOtaConfigUuids: selectedOtaUuids,
      selectedDongleConfigUuids: selectedDongleUuids,
    })
      .then((res) => {
        const parts: string[] = [];
        if (res.pushed) parts.push(`新增产品 ${res.pushed} 个`);
        if (res.configOnlyProducts?.length) {
          parts.push(`同步配置 ${res.configOnlyProducts.length} 个产品`);
        }
        if (res.pushedOtaConfigs) parts.push(`OTA配置 ${res.pushedOtaConfigs} 个`);
        if (res.pushedDongleConfigs) {
          parts.push(`Dongle配置 ${res.pushedDongleConfigs} 条`);
        }
        if (res.skippedRelations) parts.push(`跳过关联 ${res.skippedRelations} 条`);
        if (res.skippedOtaResources) {
          parts.push(`跳过功能配置 ${res.skippedOtaResources} 条`);
        }
        if (res.skippedProducts?.length) {
          parts.push(`未推送：${res.skippedProducts.join('、')}`);
        }
        message.success(`推送完成${parts.length ? `：${parts.join('，')}` : ''}`);
        onClose?.(true);
      })
      .finally(() => setPushing(false));
  };

  // 打开弹窗自动对比
  useEffect(() => {
    if (uuids?.length) {
      setPeerConfigured(true);
      setInnerUuids(uuids);
      runCompare(uuids);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uuids]);

  const canPush =
    items.some((item) => item.canSync) ||
    selectedOtaUuids.length > 0 ||
    selectedDongleUuids.length > 0;

  return (
    <Modal
      title={`推送到${peerName}（${innerUuids?.length ?? 0} 个产品）`}
      open={!!uuids?.length}
      afterClose={() => {
        setInnerUuids(undefined);
        setItems([]);
        setSelectedOtaUuids([]);
        setSelectedDongleUuids([]);
      }}
      width={
        items.some(
          (item) =>
            item.peerStatus === 'model_conflict' ||
            item.peerStatus === 'exists',
        )
          ? 1120
          : 720
      }
      maskClosable={false}
      onCancel={() => onClose?.()}
      footer={
        peerConfigured
          ? [
              <Button key="cancel" onClick={() => onClose?.()}>
                关闭
              </Button>,
              <Button
                key="compare"
                icon={<SyncOutlined />}
                loading={comparing}
                onClick={() => runCompare()}
              >
                重新对比
              </Button>,
              <Button
                key="push"
                type="primary"
                disabled={!canPush}
                loading={pushing}
                onClick={runPush}
              >
                确认推送
              </Button>,
            ]
          : [
              <Button key="cancel" type="primary" onClick={() => onClose?.()}>
                关闭
              </Button>,
            ]
      }
    >
      <Spin spinning={comparing}>
        {!peerConfigured && (
          <Alert
            type="warning"
            showIcon
            message={`${peerName}推送未启用（请配置 PEER_ENABLE=true 及 PEER_PG_* 连接信息）`}
          />
        )}
        {peerConfigured && !items.length && !comparing && (
          <Alert type="info" showIcon message="正在准备对比…" />
        )}
        <Space direction="vertical" size={12} style={{ width: '100%' }}>
          {items.map((item) => (
            <CompareItemBlock
              key={item.uuid}
              item={item}
              peerName={peerName}
              selectedOtaUuids={selectedOtaUuids}
              selectedDongleUuids={selectedDongleUuids}
              onToggleOta={(uuid, checked) => toggleUuid(setSelectedOtaUuids, uuid, checked)}
              onToggleDongle={(uuid, checked) =>
                toggleUuid(setSelectedDongleUuids, uuid, checked)
              }
            />
          ))}
        </Space>
      </Spin>
    </Modal>
  );
};

export default Sync;
