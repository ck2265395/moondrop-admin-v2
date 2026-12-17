import type {
  GetPchubFunctionModuleReq,
  GetPchubFunctionModuleRes,
  PostPchubFunctionModuleReq,
} from '@/services/modules/pchub-function-module';
import {
  deletePchubFunctionModule,
  getPchubFunctionModuleIndex,
  patchPchubFunctionModule,
  patchPchubFunctionModuleSort,
  postPchubFunctionModule,
} from '@/services/modules/pchub-function-module';
import { manualLanguages } from '@/utils/data';
import { DeleteOutlined, HolderOutlined, PlusOutlined } from '@ant-design/icons';
import {
  DrawerForm,
  PageContainer,
  ProFormDigit,
  ProFormSelect,
  ProFormText,
  ProTable,
} from '@ant-design/pro-components';
import { useRequest } from 'ahooks';
import {
  Button,
  Col,
  Form,
  Grid,
  Input,
  message,
  Popconfirm,
  Row,
  Select,
  Space,
  Switch,
  Tag,
  Tooltip,
} from 'antd';
import { useEffect, useMemo, useRef, useState } from 'react';

/** 固定展示的核心语种，其余语种走「其他语言」动态新增 */
const CORE_LANG_CODES = ['zh-CN', 'zh-TW', 'en-US', 'ja-JP', 'ko-KR'];

const LANG_LABEL_MAP: Record<string, string> = {
  ...manualLanguages.reduce<Record<string, string>>(
    (acc, item) => ({ ...acc, [item.key]: item.value }),
    {},
  ),
  'zh-CN': '简中',
  'zh-TW': '繁中',
  'en-US': '英',
  'ja-JP': '日',
  'ko-KR': '韩',
};

const extraLangOptions = manualLanguages
  .filter((item) => !CORE_LANG_CODES.includes(item.key))
  .map((item) => ({ label: item.value, value: item.key }));

const renderLangName = (value?: string) => (value?.trim() ? value : '--');

interface ModuleFormData {
  nameZhCN: string;
  nameZhTW?: string;
  nameEnUS?: string;
  nameJaJP?: string;
  nameKoKR?: string;
  extraLangs?: { lang?: string; text?: string }[];
  sort: number;
  status: number;
}

const EditModule = ({
  data,
  reload,
}: {
  data?: GetPchubFunctionModuleRes;
  reload?: () => void;
}) => {
  const { md } = Grid.useBreakpoint();
  const [form] = Form.useForm<ModuleFormData>();
  const extraLangRows = Form.useWatch('extraLangs', { form, preserve: true });
  const usedLangs = new Set<string>([
    ...CORE_LANG_CODES,
    ...(extraLangRows ?? []).map((item) => item?.lang).filter((lang): lang is string => !!lang),
  ]);
  const { runAsync: postRun } = useRequest(postPchubFunctionModule, {
    manual: true,
    onSuccess: () => {
      message.success('操作成功');
      reload?.();
    },
  });
  const { runAsync: patchRun } = useRequest(patchPchubFunctionModule, {
    manual: true,
    onSuccess: () => {
      message.success('操作成功');
      reload?.();
    },
  });

  return (
    <DrawerForm
      form={form}
      layout="vertical"
      title={data ? '编辑功能模块' : '新建功能模块'}
      trigger={
        <Button type={data ? 'link' : 'primary'} size={data ? 'small' : 'middle'}>
          {data ? '编辑' : '新建'}
        </Button>
      }
      drawerProps={{ width: md ? 520 : '100%', maskClosable: false, getContainer: undefined }}
      initialValues={{ status: 1, sort: 0, extraLangs: [] }}
      onVisibleChange={(visible) => {
        if (visible && data) {
          const extras = Object.entries(data.name ?? {}).filter(
            ([code, text]) => !CORE_LANG_CODES.includes(code) && !!text?.trim(),
          );
          form.setFieldsValue({
            nameZhCN: data.name['zh-CN'],
            nameZhTW: data.name['zh-TW'],
            nameEnUS: data.name['en-US'],
            nameJaJP: data.name['ja-JP'],
            nameKoKR: data.name['ko-KR'],
            extraLangs: extras.map(([lang, text]) => ({ lang, text })),
            sort: data.sort,
            status: data.status,
          });
        }
        if (!visible) {
          form.resetFields();
        }
      }}
      onFinish={(values: ModuleFormData) => {
        const extraName = (values.extraLangs ?? []).reduce<Record<string, string>>((acc, item) => {
          const lang = item?.lang?.trim();
          const text = item?.text?.trim();
          if (lang && text && !CORE_LANG_CODES.includes(lang)) {
            acc[lang] = text;
          }
          return acc;
        }, {});
        const payload: PostPchubFunctionModuleReq = {
          name: {
            'zh-CN': values.nameZhCN.trim(),
            ...(values.nameZhTW?.trim() ? { 'zh-TW': values.nameZhTW.trim() } : {}),
            ...(values.nameEnUS?.trim() ? { 'en-US': values.nameEnUS.trim() } : {}),
            ...(values.nameJaJP?.trim() ? { 'ja-JP': values.nameJaJP.trim() } : {}),
            ...(values.nameKoKR?.trim() ? { 'ko-KR': values.nameKoKR.trim() } : {}),
            ...extraName,
          },
          sort: values.sort ?? 0,
          status: values.status ?? 1,
        };
        const request = data ? patchRun(payload, data.uuid) : postRun(payload);
        return request.then(() => true).catch(() => false);
      }}
    >
      <ProFormText
        name="nameZhCN"
        label="中文（简体）"
        rules={[{ required: true, message: '请输入' }]}
      />
      <ProFormText
        name="nameZhTW"
        label="中文（繁体）"
        fieldProps={{ placeholder: '可选，为空回退简体' }}
      />
      <ProFormText
        name="nameEnUS"
        label="英文"
        fieldProps={{ placeholder: '可选，为空回退中文' }}
      />
      <ProFormText
        name="nameJaJP"
        label="日文"
        fieldProps={{ placeholder: '可选，为空回退英文/中文' }}
      />
      <ProFormText
        name="nameKoKR"
        label="韩文"
        fieldProps={{ placeholder: '可选，为空回退英文/中文' }}
      />
      <div style={{ marginBottom: 8, color: 'rgba(0, 0, 0, 0.45)' }}>其他语言</div>
      <Form.List name="extraLangs">
        {(fields, { add, remove }) => (
          <>
            {fields.map((field) => {
              const currentLang = extraLangRows?.[field.name]?.lang;
              return (
                <Row gutter={8} key={field.key} style={{ marginBottom: 8 }}>
                  <Col flex="128px">
                    <Form.Item
                      name={[field.name, 'lang']}
                      rules={[{ required: true, message: '请选择语言' }]}
                      style={{ marginBottom: 0 }}
                    >
                      <Select
                        placeholder="语言"
                        showSearch
                        optionFilterProp="label"
                        options={extraLangOptions.map((option) => ({
                          ...option,
                          disabled: usedLangs.has(option.value) && option.value !== currentLang,
                        }))}
                      />
                    </Form.Item>
                  </Col>
                  <Col flex="auto">
                    <Form.Item
                      name={[field.name, 'text']}
                      rules={[{ required: true, message: '请输入该语言名称' }]}
                      style={{ marginBottom: 0 }}
                    >
                      <Input placeholder="该语言名称" maxLength={50} />
                    </Form.Item>
                  </Col>
                  <Col flex="32px">
                    <Button
                      type="text"
                      danger
                      icon={<DeleteOutlined />}
                      onClick={() => remove(field.name)}
                    />
                  </Col>
                </Row>
              );
            })}
            <Button
              type="dashed"
              block
              icon={<PlusOutlined />}
              style={{ marginBottom: 16 }}
              onClick={() => {
                const hasAvailable = extraLangOptions.some(
                  (option) => !usedLangs.has(option.value),
                );
                if (!hasAvailable) {
                  message.warning('所有可用语言都已添加');
                  return;
                }
                add({ text: '' });
              }}
            >
              新增其他语言
            </Button>
          </>
        )}
      </Form.List>
      <ProFormDigit name="sort" label="排序" min={0} fieldProps={{ precision: 0 }} />
      <ProFormSelect
        name="status"
        label="状态"
        options={[
          { label: '启用', value: 1 },
          { label: '禁用', value: 0 },
        ]}
      />
    </DrawerForm>
  );
};

const PchubModuleTab = () => {
  const [rows, setRows] = useState<GetPchubFunctionModuleRes[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [filter, setFilter] = useState<{ keyword?: string; status?: number }>({});
  const [deleteLoading, setDeleteLoading] = useState<Record<string, boolean>>({});
  const [patchLoading, setPatchLoading] = useState<Record<string, boolean>>({});
  const dragIndex = useRef<number | null>(null);

  const loadRows = () => {
    setLoading(true);
    getPchubFunctionModuleIndex({})
      .then((res) => setRows(res.list))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadRows();
  }, []);

  const dragEnabled = !filter.keyword?.trim() && filter.status === undefined;

  const visibleRows = useMemo(() => {
    const keyword = filter.keyword?.trim().toLowerCase();
    return rows.filter((item) => {
      if (filter.status !== undefined && item.status !== filter.status) return false;
      if (!keyword) return true;
      const zhCN = item.name?.['zh-CN']?.toLowerCase() ?? '';
      const enUS = item.name?.['en-US']?.toLowerCase() ?? '';
      return zhCN.includes(keyword) || enUS.includes(keyword);
    });
  }, [rows, filter]);

  const handleDrop = (targetIndex: number) => {
    const sourceIndex = dragIndex.current;
    dragIndex.current = null;
    if (sourceIndex === null || sourceIndex === targetIndex) return;
    const next = [...rows];
    const [moved] = next.splice(sourceIndex, 1);
    next.splice(targetIndex, 0, moved);
    setRows(next);
    setSaving(true);
    patchPchubFunctionModuleSort(next.map((item) => item.uuid))
      .then(() => {
        message.success('排序已保存');
        loadRows();
      })
      .catch(() => undefined)
      .finally(() => setSaving(false));
  };

  const handleDelete = (uuid: string) => {
    setDeleteLoading((prev) => ({ ...prev, [uuid]: true }));
    deletePchubFunctionModule(uuid)
      .then(() => {
        message.success('删除成功');
        loadRows();
      })
      .finally(() => {
        setDeleteLoading((prev) => ({ ...prev, [uuid]: false }));
      });
  };

  const handlePatch = (status: 0 | 1, uuid: string) => {
    setPatchLoading((prev) => ({ ...prev, [uuid]: true }));
    patchPchubFunctionModule({ status }, uuid)
      .then(() => {
        message.success('操作成功');
        loadRows();
      })
      .finally(() => {
        setPatchLoading((prev) => ({ ...prev, [uuid]: false }));
      });
  };

  return (
    <ProTable<GetPchubFunctionModuleRes, GetPchubFunctionModuleReq>
      rowKey="uuid"
      dataSource={visibleRows}
      loading={loading || saving}
      pagination={false}
      onSubmit={(params) => {
        const status = params.status as number | string | undefined;
        setFilter({
          keyword: (params.keyword as string) || undefined,
          status: status === undefined || status === '' ? undefined : Number(status),
        });
      }}
      onReset={() => setFilter({})}
      columnsState={{ defaultValue: { sort: { show: false } } }}
      toolBarRender={() => [<EditModule key="add" reload={loadRows} />]}
      onRow={(_, index) =>
        dragEnabled && index !== undefined
          ? {
              draggable: true,
              onDragStart: () => {
                dragIndex.current = index;
              },
              onDragOver: (event) => event.preventDefault(),
              onDrop: () => handleDrop(index),
            }
          : {}
      }
      scroll={{ x: 'max-content' }}
      columns={[
        {
          align: 'center',
          title: '序号',
          key: 'index',
          width: 80,
          search: false,
          render: (_, __, index) => (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                cursor: dragEnabled ? 'move' : 'default',
              }}
            >
              {dragEnabled ? <HolderOutlined style={{ color: 'rgba(0,0,0,0.45)' }} /> : null}
              {index + 1}
            </span>
          ),
        },
        {
          align: 'center',
          title: '关键词',
          dataIndex: 'keyword',
          hideInTable: true,
          fieldProps: { placeholder: '中文/英文名称' },
        },
        {
          align: 'left',
          title: '名称（简中）',
          dataIndex: 'zhCN',
          search: false,
          width: 160,
          ellipsis: true,
          render: (_, record) => renderLangName(record.name?.['zh-CN']),
        },
        {
          align: 'left',
          title: '名称（繁中）',
          dataIndex: 'zhTW',
          search: false,
          width: 140,
          ellipsis: true,
          render: (_, record) => renderLangName(record.name?.['zh-TW']),
        },
        {
          align: 'left',
          title: '名称（英文）',
          dataIndex: 'enUS',
          search: false,
          width: 140,
          ellipsis: true,
          render: (_, record) => renderLangName(record.name?.['en-US']),
        },
        {
          align: 'left',
          title: '名称（日文）',
          dataIndex: 'jaJP',
          search: false,
          width: 140,
          ellipsis: true,
          render: (_, record) => renderLangName(record.name?.['ja-JP']),
        },
        {
          align: 'left',
          title: '名称（韩文）',
          dataIndex: 'koKR',
          search: false,
          width: 140,
          ellipsis: true,
          render: (_, record) => renderLangName(record.name?.['ko-KR']),
        },
        {
          align: 'center',
          title: '其他语言',
          key: 'extraLangs',
          search: false,
          width: 110,
          render: (_, record) => {
            const names = (record.name ?? {}) as Record<string, string | undefined>;
            const extras = Object.entries(names).filter(
              ([code, text]) => !CORE_LANG_CODES.includes(code) && text?.trim(),
            );
            if (!extras.length) return '--';
            return (
              <Tooltip
                title={
                  <div>
                    {extras.map(([code, text]) => (
                      <div key={code}>{`${LANG_LABEL_MAP[code] ?? code}：${text}`}</div>
                    ))}
                  </div>
                }
              >
                <Tag color="blue">+{extras.length}</Tag>
              </Tooltip>
            );
          },
        },
        {
          align: 'center',
          title: '排序',
          dataIndex: 'sort',
          width: 80,
          search: false,
        },
        {
          align: 'center',
          title: '状态',
          dataIndex: 'status',
          width: 90,
          valueEnum: { 1: '启用', 0: '禁用' },
          render: (_, record) => (
            <Switch
              checked={record.status === 1}
              loading={patchLoading[record.uuid]}
              onChange={() => handlePatch(record.status === 1 ? 0 : 1, record.uuid)}
            />
          ),
        },
        {
          align: 'center',
          title: '创建时间',
          dataIndex: 'createTime',
          width: 165,
          search: false,
          valueType: 'dateTime',
        },
        {
          align: 'center',
          title: '操作',
          valueType: 'option',
          width: 150,
          render: (_, record) => (
            <Space>
              <EditModule data={record} reload={loadRows} />
              <Popconfirm title="确定删除吗?" onConfirm={() => handleDelete(record.uuid)}>
                <Button danger type="link" size="small" loading={deleteLoading[record.uuid]}>
                  删除
                </Button>
              </Popconfirm>
            </Space>
          ),
        },
      ]}
    />
  );
};

export default () => (
  <PageContainer>
    <PchubModuleTab />
  </PageContainer>
);
