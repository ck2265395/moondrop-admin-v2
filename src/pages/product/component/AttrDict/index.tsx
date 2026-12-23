import {
  getProductAttrAll,
  patchProductAttr,
  postProductAttr,
  ProductAttrType,
} from '@/services/modules/product-attr';
import type {
  GetProductAttrRes,
  ProductAttrOption,
} from '@/services/modules/product-attr';
import { PlusOutlined } from '@ant-design/icons';
import {
  ModalForm,
  ProFormDigit,
  ProFormSelect,
  ProFormSwitch,
  ProFormText,
  ProFormTextArea,
} from '@ant-design/pro-components';
import { useRequest } from 'ahooks';
import { Button, Form, Input, message, Space, Switch, Table, Tag } from 'antd';
import { useState } from 'react';

const TYPE_LABELS: Record<ProductAttrType, string> = {
  [ProductAttrType.BOOLEAN]: '布尔值',
  [ProductAttrType.NUMBER]: '数字',
  [ProductAttrType.STRING]: '单行文本',
  [ProductAttrType.TEXT]: '多行文本',
  [ProductAttrType.ENUM]: '下拉单选',
  [ProductAttrType.MULTI_ENUM]: '下拉多选',
};

const TYPE_COLORS: Record<ProductAttrType, string> = {
  [ProductAttrType.BOOLEAN]: 'blue',
  [ProductAttrType.NUMBER]: 'cyan',
  [ProductAttrType.STRING]: 'default',
  [ProductAttrType.TEXT]: 'default',
  [ProductAttrType.ENUM]: 'purple',
  [ProductAttrType.MULTI_ENUM]: 'magenta',
};

const TYPE_OPTIONS = Object.values(ProductAttrType).map((value) => ({
  value,
  label: TYPE_LABELS[value],
}));

/** 展示位置锚点：与产品表单固定字段顺序保持一致（后端 PRODUCT_FIXED_ANCHORS 同步） */
const FIXED_ANCHORS: { key: string; label: string }[] = [
  { key: 'model', label: '型号' },
  { key: 'type', label: '类型' },
  { key: 'hasotaconfig', label: '是否OTA配置' },
  { key: 'istws', label: '是否TWS' },
  { key: 'isSpeaker', label: '是否音箱' },
  { key: 'showBleButton', label: '是否显示BLE按钮' },
  { key: 'isGamingHeadphone', label: '是否游戏耳机' },
  { key: 'isDacAmp', label: '是否解码耳放' },
  { key: 'isDongleUpgradable', label: '是否支持Dongle升级' },
  { key: 'retrieveSkuViaSn', label: '通过SN码获取SKU值' },
  { key: 'isTotalGainSupported', label: '支持总增益' },
  { key: 'isPreGainSupported', label: '支持前级增益' },
  { key: 'targetlink', label: '商品链接' },
  { key: 'languageType', label: '语言类型' },
  { key: 'eqBands', label: 'EQ段数' },
  { key: 'gainRange', label: '增益范围' },
  { key: 'qRange', label: 'Q值范围' },
  { key: 'supportedFilterTypes', label: '支持滤波器类型' },
  { key: 'variants', label: '颜色版本（SKU）' },
];

const DEFAULT_ANCHOR_LABEL = '排在固定属性之后';

const isOptionType = (type?: ProductAttrType) =>
  type === ProductAttrType.ENUM || type === ProductAttrType.MULTI_ENUM;

const anchorLabel = (anchorKey?: string): string => {
  const fixed = FIXED_ANCHORS.find((item) => item.key === anchorKey);
  return fixed ? `排在「${fixed.label}」之后` : DEFAULT_ANCHOR_LABEL;
};

const formatDefaultValue = (record: GetProductAttrRes): string => {
  const { defaultValue, options, type } = record;
  if (defaultValue === null || defaultValue === undefined || defaultValue === '') {
    return '';
  }
  if (typeof defaultValue === 'boolean') return defaultValue ? '是' : '否';
  const labelOf = (value: string) =>
    options?.find((option) => option.value === value)?.label ?? value;
  if (Array.isArray(defaultValue)) {
    return defaultValue.map((item) => labelOf(String(item))).join('、');
  }
  if (type === ProductAttrType.ENUM) return labelOf(String(defaultValue));
  return String(defaultValue);
};

export default () => {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<GetProductAttrRes>();
  const [form] = Form.useForm();
  const type = Form.useWatch('type', form) as ProductAttrType | undefined;
  const watchedKey = Form.useWatch('key', form) as string | undefined;
  const keyPreview = editing?.key ?? watchedKey ?? '';
  const watchedOptions = Form.useWatch('options', form) as
    | ProductAttrOption[]
    | undefined;
  const { data = [], loading, refresh } = useRequest(getProductAttrAll);

  /** 展示位置选项：固定字段在前，扩展属性在后（编辑时排除自身） */
  const positionOptions = [
    ...FIXED_ANCHORS.map((item) => ({
      value: item.key,
      label: `排在「${item.label}」之后`,
    })),
    ...data
      .filter((item) => item.uuid !== editing?.uuid)
      .map((item) => ({ value: item.key, label: `排在「${item.name}」之后` })),
  ];

  const openCreate = () => {
    setEditing(undefined);
    form.resetFields();
    form.setFieldsValue({
      type: ProductAttrType.BOOLEAN,
      isPublic: true,
    });
    setModalOpen(true);
  };

  const openEdit = (record: GetProductAttrRes) => {
    setEditing(record);
    form.resetFields();
    form.setFieldsValue({
      key: record.key,
      name: record.name,
      type: record.type,
      defaultValue: record.defaultValue ?? undefined,
      options: record.options ?? [],
      isPublic: record.isPublic,
      remark: record.remark,
      afterKey: undefined,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (values: Record<string, any>) => {
    const options: ProductAttrOption[] = (values.options ?? [])
      .filter((option?: ProductAttrOption) => option?.value?.trim())
      .map((option: ProductAttrOption) => ({
        value: option.value.trim(),
        label: (option.label ?? option.value).trim(),
      }));
    if (isOptionType(values.type) && !options.length) {
      message.error('下拉类型至少需要一个选项');
      return false;
    }
    const payload = {
      name: values.name?.trim(),
      defaultValue: values.defaultValue,
      options,
      isPublic: values.isPublic,
      remark: values.remark,
      afterKey: values.afterKey,
    };
    if (editing) {
      await patchProductAttr(editing.uuid, payload);
      message.success('已保存');
    } else {
      await postProductAttr({
        key: values.key?.trim(),
        type: values.type,
        ...payload,
      });
      message.success('已新增');
    }
    setModalOpen(false);
    refresh();
    return true;
  };

  const handleToggleStatus = async (record: GetProductAttrRes, checked: boolean) => {
    await patchProductAttr(record.uuid, { status: checked ? 1 : 0 });
    message.success(checked ? '已启用' : '已停用');
    refresh();
  };

  const columns = [
    {
      title: '名称',
      dataIndex: 'name',
    },
    {
      title: '属性键',
      dataIndex: 'key',
      render: (value: string) => <span style={{ fontFamily: 'monospace' }}>{value}</span>,
    },
    {
      title: '值类型',
      dataIndex: 'type',
      width: 110,
      render: (value: ProductAttrType) => (
        <Tag color={TYPE_COLORS[value]}>{TYPE_LABELS[value]}</Tag>
      ),
    },
    {
      title: '默认值',
      dataIndex: 'defaultValue',
      render: (_: unknown, record: GetProductAttrRes) => formatDefaultValue(record),
    },
    {
      title: '展示位置',
      dataIndex: 'anchorKey',
      width: 200,
      render: (value: string) => anchorLabel(value),
    },
    {
      title: '对外输出',
      dataIndex: 'isPublic',
      width: 90,
      render: (value: boolean) => (value ? '是' : '否'),
    },
    {
      title: '状态',
      dataIndex: 'status',
      width: 100,
      render: (value: number, record: GetProductAttrRes) => (
        <Switch
          size="small"
          checked={value === 1}
          checkedChildren="启用"
          unCheckedChildren="停用"
          onChange={(checked) => handleToggleStatus(record, checked)}
        />
      ),
    },
    {
      title: '操作',
      width: 80,
      render: (_: unknown, record: GetProductAttrRes) => (
        <Button type="link" style={{ padding: 0 }} onClick={() => openEdit(record)}>
          编辑
        </Button>
      ),
    },
  ];

  const renderDefaultValueField = () => {
    switch (type) {
      case ProductAttrType.BOOLEAN:
        return (
          <ProFormSelect
            name="defaultValue"
            label="默认值"
            allowClear
            options={[
              { value: true, label: '是' },
              { value: false, label: '否' },
            ]}
          />
        );
      case ProductAttrType.NUMBER:
        return <ProFormDigit name="defaultValue" label="默认值" />;
      case ProductAttrType.TEXT:
        return <ProFormTextArea name="defaultValue" label="默认值" />;
      case ProductAttrType.ENUM:
      case ProductAttrType.MULTI_ENUM:
        return (
          <ProFormSelect
            name="defaultValue"
            label="默认值"
            allowClear
            fieldProps={{ mode: type === ProductAttrType.MULTI_ENUM ? 'multiple' : undefined }}
            options={(watchedOptions ?? [])
              .filter((option) => option?.value)
              .map((option) => ({ value: option.value, label: option.label || option.value }))}
          />
        );
      default:
        return <ProFormText name="defaultValue" label="默认值" />;
    }
  };

  return (
    <>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 16,
        }}
      >
        <span style={{ color: 'rgba(0, 0, 0, 0.45)' }}>
          属性会直接出现在产品新建/编辑弹窗中，可指定排在任一固定字段之后，新增无需发版。
        </span>
        <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
          新增属性
        </Button>
      </div>
      <Table
        rowKey="uuid"
        size="small"
        loading={loading}
        columns={columns}
        dataSource={data}
        pagination={false}
      />
      <ModalForm
        title={editing ? '编辑属性' : '新增属性'}
        form={form}
        open={modalOpen}
        modalProps={{
          maskClosable: false,
          destroyOnClose: false,
          onCancel: () => setModalOpen(false),
        }}
        onFinish={handleSubmit}
      >
        <ProFormText
          name="name"
          label="属性名称"
          placeholder="如 是否显示BLE按钮"
          rules={[{ required: true, message: '请输入' }]}
        />
        <ProFormText
          name="key"
          label="属性键"
          placeholder="如 showBleButton"
          disabled={Boolean(editing)}
          extra={
            <span>
              数据库字段：
              <span style={{ fontFamily: 'monospace' }}>
                PRODUCT.attrs.{keyPreview || 'xxx'}
              </span>
              {keyPreview.includes('_')
                ? '，扩展属性存于 JSONB 且原样保存，不会自动转下划线，建议用 camelCase'
                : '，扩展属性存于 JSONB，key 原样保存'}
            </span>
          }
          rules={[
            { required: true, message: '请输入' },
            {
              pattern: /^[a-z][a-zA-Z0-9]{1,49}$/,
              message: '请使用 camelCase：小写字母开头，仅字母数字',
            },
          ]}
        />
        <ProFormSelect
          name="type"
          label="值类型"
          options={TYPE_OPTIONS}
          disabled={Boolean(editing)}
          rules={[{ required: true, message: '请选择' }]}
        />
        {renderDefaultValueField()}
        {isOptionType(type) && (
          <Form.List name="options">
            {(fields, { add, remove }) => (
              <Form.Item label="选项">
                <Space direction="vertical" style={{ width: '100%' }}>
                  {fields.map((field) => (
                    <Space key={field.key} align="baseline" style={{ width: '100%' }}>
                      <Form.Item
                        name={[field.name, 'value']}
                        rules={[{ required: true, message: '请输入值' }]}
                        noStyle
                      >
                        <Input placeholder="值" style={{ width: 160 }} />
                      </Form.Item>
                      <Form.Item name={[field.name, 'label']} noStyle>
                        <Input placeholder="显示名称" style={{ width: 160 }} />
                      </Form.Item>
                      <Button type="link" style={{ padding: 0 }} onClick={() => remove(field.name)}>
                        删除
                      </Button>
                    </Space>
                  ))}
                  <Button type="dashed" block onClick={() => add({ value: '', label: '' })}>
                    添加选项
                  </Button>
                </Space>
              </Form.Item>
            )}
          </Form.List>
        )}
        <ProFormSelect
          name="afterKey"
          label="展示位置"
          allowClear
          placeholder={editing ? '不选择则保持原位' : `不选择则${DEFAULT_ANCHOR_LABEL}`}
          options={positionOptions}
          extra="选择固定字段则插在该字段之后；选择其他属性则与它同组并排在其后"
        />
        <ProFormSwitch
          name="isPublic"
          label="对外输出"
          checkedChildren="是"
          unCheckedChildren="否"
        />
        <ProFormTextArea name="remark" label="备注" />
      </ModalForm>
    </>
  );
};
