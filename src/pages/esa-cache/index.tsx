import type {
  EsaCacheTargetItem,
  EsaCacheTargetKey,
} from '@/services/modules/esa-cache';
import {
  getEsaCacheTargets,
  postEsaCachePurge,
} from '@/services/modules/esa-cache';
import { PageContainer } from '@ant-design/pro-components';
import { useRequest } from 'ahooks';
import {
  Alert,
  Button,
  Card,
  Descriptions,
  message,
  Modal,
  Popconfirm,
  Space,
  Table,
  Typography,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useState } from 'react';

const PURGE_TIP =
  '目录刷新会清除该目录下全部缓存，提交后通常数秒到数十秒生效；基础版每日 100 次目录刷新额度。';

const DISABLED_TIP =
  '当前环境未启用 ESA 缓存刷新（未配置 ESA_ENABLED / ESA_SITE_ID / ESA_ACCESS_KEY_ID / ESA_ACCESS_KEY_SECRET），仅支持查看';

const CACHE_MODE_LABEL: Record<string, string> = {
  follow_origin: '跟随源站',
  no_cache: '不缓存',
  override_origin: '覆盖源站',
  follow_origin_bypass: '跟随源站（无策略则不缓存）',
  follow_origin_override: '跟随源站（无策略则用自定义 TTL）',
};

const formatCacheMode = (value?: string): string => {
  if (!value) return '-';
  const label = CACHE_MODE_LABEL[value];
  return label ? `${label}（${value}）` : value;
};

const formatTtlValue = (value?: number | null): string =>
  value === null || value === undefined ? '-' : `${value}s`;

export default () => {
  const { data, loading, refresh } = useRequest(getEsaCacheTargets);
  const [selectedKeys, setSelectedKeys] = useState<EsaCacheTargetKey[]>([]);
  const [ruleDetail, setRuleDetail] = useState<EsaCacheTargetItem | null>(null);
  const enabled = Boolean(data?.enabled);
  const targets = data?.targets ?? [];
  const quota = data?.quota;

  const { run: purgeRun, loading: purging } = useRequest(postEsaCachePurge, {
    manual: true,
    onSuccess: (res) => {
      message.success(
        `已提交刷新任务${res.taskId ? `（TaskId：${res.taskId}）` : ''}，约数秒后生效`,
      );
      setSelectedKeys([]);
      refresh();
    },
  });

  const renderPurgeButton = (record: EsaCacheTargetItem) => (
    <Popconfirm
      title={`将清理「${record.name}」目录下全部缓存，确认？`}
      onConfirm={() => purgeRun([record.key])}
    >
      <Button type="link" size="small" disabled={purging}>
        刷新
      </Button>
    </Popconfirm>
  );

  const columns: ColumnsType<EsaCacheTargetItem> = [
    { title: '接口名称', dataIndex: 'name', width: 180 },
    { title: '对应接口', dataIndex: 'api', width: 320 },
    {
      title: '刷新目录',
      dataIndex: 'directory',
      render: (value: string) => (
        <Typography.Text copyable>{value}</Typography.Text>
      ),
    },
    {
      title: '缓存 TTL',
      dataIndex: 'ttlSeconds',
      width: 180,
      render: (value: number | null | undefined, record) => {
        if (value === null || value === undefined) {
          return <Typography.Text type="secondary">-</Typography.Text>;
        }
        return (
          <Space direction="vertical" size={0}>
            <span>{value}s</span>
            {record.ruleName ? (
              <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                {record.ruleName}
              </Typography.Text>
            ) : null}
          </Space>
        );
      },
    },
    {
      title: '操作',
      key: 'action',
      width: 150,
      render: (_, record) => (
        <Space size={4}>
          {enabled ? renderPurgeButton(record) : null}
          {record.rule ? (
            <Button
              type="link"
              size="small"
              onClick={() => setRuleDetail(record)}
            >
              规则详情
            </Button>
          ) : null}
        </Space>
      ),
    },
  ];

  return (
    <PageContainer title={false}>
      <Card title="ESA 缓存">
        <Alert
          type={data && !enabled ? 'warning' : 'info'}
          showIcon
          message={data && !enabled ? DISABLED_TIP : PURGE_TIP}
          style={{ marginBottom: 16 }}
        />
        {data?.rulesError ? (
          <Alert
            type="warning"
            showIcon
            message={`ESA 缓存规则拉取失败：${data.rulesError}`}
            style={{ marginBottom: 16 }}
          />
        ) : null}
        {data?.quotaError ? (
          <Alert
            type="warning"
            showIcon
            message={`ESA 目录刷新配额拉取失败：${data.quotaError}`}
            style={{ marginBottom: 16 }}
          />
        ) : null}
        {enabled ? (
          <Space style={{ marginBottom: 16 }} size={16}>
            <Popconfirm
              title={`将清理所选 ${selectedKeys.length} 个接口目录下全部缓存，确认？`}
              onConfirm={() => purgeRun(selectedKeys)}
            >
              <Button
                type="primary"
                disabled={!selectedKeys.length}
                loading={purging}
              >
                刷新所选
              </Button>
            </Popconfirm>
            {quota?.remaining !== null && quota?.remaining !== undefined ? (
              <Typography.Text type="secondary">
                今日目录刷新剩余 {quota.remaining} / {quota.quota} 次
                {quota.remaining30Day !== null &&
                quota.remaining30Day !== undefined
                  ? `，30 天剩余 ${quota.remaining30Day} / ${quota.quota30Day} 次`
                  : ''}
              </Typography.Text>
            ) : null}
          </Space>
        ) : null}
        <Table<EsaCacheTargetItem>
          rowKey="key"
          loading={loading}
          columns={columns}
          dataSource={targets}
          pagination={false}
          rowSelection={{
            selectedRowKeys: selectedKeys,
            onChange: (keys) =>
              setSelectedKeys(keys as EsaCacheTargetKey[]),
            getCheckboxProps: () => ({ disabled: !enabled }),
          }}
        />
        <Modal
          title={ruleDetail ? `规则详情 - ${ruleDetail.name}` : '规则详情'}
          open={Boolean(ruleDetail)}
          onCancel={() => setRuleDetail(null)}
          footer={null}
          width={680}
          destroyOnClose
        >
          {ruleDetail?.rule ? (
            <Descriptions column={1} size="small" bordered>
              <Descriptions.Item label="规则名称">
                {ruleDetail.rule.ruleName || '-'}
              </Descriptions.Item>
              <Descriptions.Item label="规则表达式">
                <Typography.Text
                  code
                  style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-all' }}
                >
                  {ruleDetail.rule.rule || '-'}
                </Typography.Text>
              </Descriptions.Item>
              <Descriptions.Item label="优先级">
                {ruleDetail.rule.sequence ?? '-'}
              </Descriptions.Item>
              <Descriptions.Item label="边缘缓存模式">
                {formatCacheMode(ruleDetail.rule.edgeCacheMode)}
              </Descriptions.Item>
              <Descriptions.Item label="边缘缓存 TTL">
                {formatTtlValue(ruleDetail.rule.edgeCacheTtl)}
              </Descriptions.Item>
              <Descriptions.Item label="浏览器缓存模式">
                {formatCacheMode(ruleDetail.rule.browserCacheMode)}
              </Descriptions.Item>
              <Descriptions.Item label="浏览器缓存 TTL">
                {formatTtlValue(ruleDetail.rule.browserCacheTtl)}
              </Descriptions.Item>
              <Descriptions.Item label="缓存键-客户端语言">
                {ruleDetail.rule.userLanguage ?? '-'}
              </Descriptions.Item>
              <Descriptions.Item label="缓存键-设备类型">
                {ruleDetail.rule.userDeviceType ?? '-'}
              </Descriptions.Item>
              <Descriptions.Item label="缓存键-客户端地域">
                {ruleDetail.rule.userGeo ?? '-'}
              </Descriptions.Item>
              <Descriptions.Item label="查询参数模式">
                {ruleDetail.rule.queryStringMode ?? '-'}
              </Descriptions.Item>
              <Descriptions.Item label="查询参数">
                {ruleDetail.rule.queryString ?? '-'}
              </Descriptions.Item>
              <Descriptions.Item label="绕过缓存">
                {ruleDetail.rule.bypassCache ?? '-'}
              </Descriptions.Item>
              <Descriptions.Item label="回源异常使用过期缓存">
                {ruleDetail.rule.serveStale ?? '-'}
              </Descriptions.Item>
              <Descriptions.Item label="状态码缓存 TTL">
                {ruleDetail.rule.edgeStatusCodeCacheTtl ?? '-'}
              </Descriptions.Item>
            </Descriptions>
          ) : null}
        </Modal>
      </Card>
    </PageContainer>
  );
};
