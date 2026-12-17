import type {
  GetShortLinkReq,
  PostShortLinkReq,
  ShortLinkItem,
} from '@/services/modules/short-link';
import {
  deleteShortLink,
  getShortLinkAll,
  patchShortLink,
  postShortLink,
} from '@/services/modules/short-link';
import { pageToTable, renderEllipsisLink, renderIndex, tablePagination } from '@/utils/table';
import { getProductModelName } from '@/utils/utils';
import { getProductAll } from '@/services/modules/product';
import {
  DrawerForm,
  PageContainer,
  ProFormDateTimePicker,
  ProFormSelect,
  ProFormText,
  ProFormTextArea,
  ProTable,
} from '@ant-design/pro-components';
import type { ActionType } from '@ant-design/pro-components';
import { useRequest } from 'ahooks';
import { Button, Form, Grid, message, Popconfirm, Space, Switch, Typography } from 'antd';
import type { Dayjs } from 'dayjs';
import dayjs from 'dayjs';
import { useRef, useState } from 'react';

const BIZ_TYPE_OPTIONS = [
  { label: '通用', value: 'common' },
  { label: '说明书', value: 'manual' },
];

const BIZ_TYPE_VALUE_ENUM = { common: '通用', manual: '说明书' };

interface ShortLinkFormData {
  targetUrl: string;
  title?: string;
  bizType: string;
  status: number;
  expireTime?: Dayjs;
  remark?: string;
}

const EditShortLink = ({ data, reload }: { data?: ShortLinkItem; reload?: () => void }) => {
  const { md } = Grid.useBreakpoint();
  const [form] = Form.useForm<ShortLinkFormData>();
  const { runAsync: postRun } = useRequest(postShortLink, {
    manual: true,
    onSuccess: () => {
      message.success('操作成功');
      reload?.();
    },
  });
  const { runAsync: patchRun } = useRequest(patchShortLink, {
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
      title={data ? '编辑短链' : '新建短链'}
      trigger={
        <Button type={data ? 'link' : 'primary'} size={data ? 'small' : 'middle'}>
          {data ? '编辑' : '新建'}
        </Button>
      }
      drawerProps={{ width: md ? 520 : '100%', maskClosable: false, getContainer: undefined }}
      initialValues={{ status: 1, bizType: 'common' }}
      onVisibleChange={(visible) => {
        if (visible && data) {
          form.setFieldsValue({
            targetUrl: data.targetUrl,
            title: data.title,
            bizType: data.bizType,
            status: data.status,
            expireTime: data.expireTime ? dayjs(data.expireTime) : undefined,
            remark: data.remark,
          });
        }
        if (!visible) {
          form.resetFields();
        }
      }}
      onFinish={(values: ShortLinkFormData) => {
        const payload: PostShortLinkReq = {
          targetUrl: values.targetUrl.trim(),
          title: values.title?.trim(),
          bizType: values.bizType,
          status: values.status,
          // ProForm 默认把日期格式化为字符串，统一转回毫秒时间戳
          expireTime: values.expireTime ? dayjs(values.expireTime).valueOf() : 0,
          remark: values.remark?.trim(),
        };
        const request = data ? patchRun(payload, data.uuid) : postRun(payload);
        return request.then(() => true).catch(() => false);
      }}
    >
      <ProFormText
        name="targetUrl"
        label="目标地址"
        fieldProps={{ placeholder: 'https://example.com/path' }}
        rules={[
          { required: true, message: '请输入目标地址' },
          {
            pattern: /^https?:\/\//i,
            message: '目标地址必须以 http:// 或 https:// 开头',
          },
        ]}
      />
      <ProFormText
        name="title"
        label="标题"
        fieldProps={{ placeholder: '可选，便于后台识别用途', maxLength: 200 }}
      />
      <ProFormSelect
        name="bizType"
        label="业务类型"
        options={BIZ_TYPE_OPTIONS}
        disabled={!!data}
        extra={data ? '业务类型创建后不可修改' : undefined}
      />
      <ProFormDateTimePicker
        name="expireTime"
        label="过期时间"
        fieldProps={{ style: { width: '100%' }, placeholder: '留空表示永久有效' }}
      />
      <ProFormSelect
        name="status"
        label="状态"
        options={[
          { label: '启用', value: 1 },
          { label: '禁用', value: 0 },
        ]}
      />
      <ProFormTextArea
        name="remark"
        label="备注"
        fieldProps={{ autoSize: { minRows: 2 }, showCount: true, maxLength: 500 }}
      />
    </DrawerForm>
  );
};

export default () => {
  const actionRef = useRef<ActionType | undefined>(undefined);
  const reloadTable = () => {
    actionRef.current?.reload();
  };
  const [deleteLoading, setDeleteLoading] = useState<Record<string, boolean>>({});
  const [patchLoading, setPatchLoading] = useState<Record<string, boolean>>({});
  const { runAsync: deleteRun } = useRequest(deleteShortLink, {
    manual: true,
    onSuccess: () => {
      message.success('删除成功');
      actionRef.current?.reload();
    },
  });
  const { runAsync: patchRun } = useRequest(patchShortLink, {
    manual: true,
    onSuccess: () => {
      message.success('操作成功');
      actionRef.current?.reload();
    },
  });

  const handleDelete = async (uuid: string) => {
    setDeleteLoading((prev) => ({ ...prev, [uuid]: true }));
    try {
      await deleteRun(uuid);
    } catch {
      // 错误提示已由请求层统一处理
    } finally {
      setDeleteLoading((prev) => ({ ...prev, [uuid]: false }));
    }
  };

  const handleToggleStatus = async (record: ShortLinkItem) => {
    setPatchLoading((prev) => ({ ...prev, [record.uuid]: true }));
    try {
      await patchRun({ status: record.status === 1 ? 0 : 1 }, record.uuid);
    } catch {
      // 错误提示已由请求层统一处理
    } finally {
      setPatchLoading((prev) => ({ ...prev, [record.uuid]: false }));
    }
  };

  return (
    <PageContainer title={false}>
      <ProTable<ShortLinkItem, GetShortLinkReq>
        actionRef={actionRef}
        rowKey="uuid"
        columnsState={{
          defaultValue: {
            bizType: { show: false },
            remark: { show: false },
          },
        }}
        pagination={tablePagination}
        toolBarRender={() => [<EditShortLink key="add" reload={reloadTable} />]}
        request={(params) => {
          // 搜索列字段名为 key（shortLinkProductSearch），映射回接口参数 bizRefUuid
          const { shortLinkProductSearch: bizRefUuid } = params as typeof params & {
            shortLinkProductSearch?: string;
          };
          return getShortLinkAll({
            pageIndex: params.current,
            pageSize: params.pageSize,
            keyword: params.keyword,
            bizType: params.bizType,
            bizRefType: bizRefUuid ? 'product' : undefined,
            bizRefUuid,
            status: params.status,
          }).then(pageToTable);
        }}
        scroll={{ x: 'max-content' }}
        columns={[
          {
            align: 'center',
            title: '序号',
            key: 'index',
            width: 80,
            search: false,
            render: renderIndex,
          },
          {
            align: 'center',
            title: '关键词',
            dataIndex: 'keyword',
            hideInTable: true,
            fieldProps: { placeholder: '短码/标题/目标地址' },
          },
          {
            align: 'left',
            title: '短链',
            dataIndex: 'code',
            search: false,
            width: 240,
            ellipsis: true,
            render: (_, record) => (
              <Typography.Text copyable={{ text: record.shortUrl }} ellipsis>
                <Typography.Link href={record.shortUrl} target="_blank" rel="noreferrer">
                  {record.shortUrl}
                </Typography.Link>
              </Typography.Text>
            ),
          },
          {
            align: 'left',
            title: '标题',
            dataIndex: 'title',
            search: false,
            width: 180,
            ellipsis: true,
            render: (_, record) => record.title || '--',
          },
          {
            align: 'left',
            title: '目标地址',
            dataIndex: 'targetUrl',
            search: false,
            width: 320,
            render: (_, record) => renderEllipsisLink(record.targetUrl),
          },
          {
            align: 'center',
            title: '业务类型',
            dataIndex: 'bizType',
            width: 110,
            valueEnum: BIZ_TYPE_VALUE_ENUM,
          },
          {
            align: 'center',
            title: '所属产品',
            // pro-table 按 key||dataIndex 全局缓存搜索列 request 结果，与其他页面区分 key 防止串缓存
            key: 'shortLinkProductSearch',
            dataIndex: 'bizRefUuid',
            hideInTable: true,
            fieldProps: {
              showSearch: true,
              optionFilterProp: 'label',
              allowClear: true,
            },
            request: async () => {
              const res = await getProductAll({});
              return res.map((item) => ({
                label: getProductModelName(item.model, item.name),
                value: item.uuid,
              }));
            },
          },
          {
            align: 'left',
            title: '所属产品',
            dataIndex: 'refName',
            width: 160,
            search: false,
            ellipsis: true,
            render: (_, record) => record.refName || '--',
          },
          {
            align: 'center',
            title: '点击次数',
            dataIndex: 'clickCount',
            width: 100,
            search: false,
          },
          {
            align: 'center',
            title: '过期时间',
            dataIndex: 'expireTime',
            width: 165,
            search: false,
            render: (_, record) =>
              record.expireTime ? dayjs(record.expireTime).format('YYYY-MM-DD HH:mm:ss') : '永久',
          },
          {
            align: 'left',
            title: '备注',
            dataIndex: 'remark',
            search: false,
            width: 180,
            ellipsis: true,
            render: (_, record) => record.remark || '--',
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
                onChange={() => handleToggleStatus(record)}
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
                <EditShortLink data={record} reload={reloadTable} />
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
    </PageContainer>
  );
};
