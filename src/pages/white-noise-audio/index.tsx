import FileUpload from '@/components/FileUpload';
import UuidCell from '@/components/UuidCell';
import { getIconAll } from '@/services/modules/icon';
import type {
  GetWhiteNoiseAudioReq,
  GetWhiteNoiseAudioRes,
  PostWhiteNoiseAudioReq,
} from '@/services/modules/white-noise-audio';
import {
  deleteWhiteNoiseAudio,
  getWhiteNoiseAudioIndex,
  patchWhiteNoiseAudio,
  postWhiteNoiseAudio,
  WhiteNoiseAudioType,
} from '@/services/modules/white-noise-audio';
import type {
  GetWhiteNoiseAudioTagReq,
  GetWhiteNoiseAudioTagRes,
  PostWhiteNoiseAudioTagReq,
} from '@/services/modules/white-noise-audio-tag';
import {
  deleteWhiteNoiseAudioTag,
  getWhiteNoiseAudioTagAll,
  getWhiteNoiseAudioTagBackfillPreview,
  getWhiteNoiseAudioTagIndex,
  patchWhiteNoiseAudioTag,
  postWhiteNoiseAudioTag,
  postWhiteNoiseAudioTagBackfill,
} from '@/services/modules/white-noise-audio-tag';
import { manualLanguages } from '@/utils/data';
import {
  pageToTable,
  renderFileDownload,
  renderIndex,
  renderThumb,
  tablePagination,
} from '@/utils/table';
import { DeleteOutlined, PlusOutlined, SyncOutlined } from '@ant-design/icons';
import {
  DrawerForm,
  PageContainer,
  ProFormDigit,
  ProFormSelect,
  ProFormText,
  ProFormTextArea,
  ProTable,
} from '@ant-design/pro-components';
import type { ActionType } from '@ant-design/pro-components';
import { useRequest } from 'ahooks';
import {
  Alert,
  Button,
  Col,
  Descriptions,
  Form,
  Grid,
  Input,
  message,
  Modal,
  Popconfirm,
  Row,
  Select,
  Space,
  Spin,
  Switch,
  Tabs,
  Tag,
  Tooltip,
} from 'antd';
import { useMemo, useRef, useState } from 'react';

const typeOptions = [
  { label: '素材', value: WhiteNoiseAudioType.MATERIAL },
  { label: '官方混音', value: WhiteNoiseAudioType.OFFICIAL },
  { label: '用户混音', value: WhiteNoiseAudioType.USER },
];

/** 固定展示的核心语种，其余语种走「其他语言」动态新增 */
const CORE_LANG_CODES = ['zh-CN', 'zh-TW', 'en-US', 'ja-JP', 'ko-KR'];

const extraLangOptions = manualLanguages
  .filter((item) => !CORE_LANG_CODES.includes(item.key))
  .map((item) => ({ label: item.value, value: item.key }));

interface AudioFormData extends Omit<PostWhiteNoiseAudioReq, 'file' | 'pic' | 'tagUuids'> {
  file: string[];
  pic?: string[];
  /** 表单暂用单选，提交时转成 tagUuids 数组 */
  tagUuid?: string;
}

const EditAudio = ({ data, reload }: { data?: GetWhiteNoiseAudioRes; reload?: () => void }) => {
  const { md } = Grid.useBreakpoint();
  const [form] = Form.useForm<AudioFormData>();
  /** 图标、标签仅素材类型需要 */
  const audioType = Form.useWatch('type', form);
  const isMaterial = audioType === WhiteNoiseAudioType.MATERIAL;
  const { data: iconOptions } = useRequest(async () => {
    const res = await getIconAll();
    return res.map((item) => ({ label: item.name, value: item.uuid }));
  });
  const { data: tagDictList } = useRequest(getWhiteNoiseAudioTagAll);
  /** 下拉选项：启用的字典标签 + 当前记录已有的历史标签（可能已禁用） */
  const tagOptions = useMemo(() => {
    const optionMap = new Map<string, string>();
    (tagDictList ?? []).forEach((item) => optionMap.set(item.uuid, item.name['zh-CN']));
    (data?.tags ?? []).forEach((tag) => {
      if (tag.uuid && !optionMap.has(tag.uuid)) {
        optionMap.set(tag.uuid, tag.name);
      }
    });
    return Array.from(optionMap, ([value, label]) => ({ label, value }));
  }, [tagDictList, data]);
  const { runAsync: postRun } = useRequest(postWhiteNoiseAudio, {
    manual: true,
    onSuccess: () => {
      message.success('操作成功');
      reload?.();
    },
  });
  const { runAsync: patchRun } = useRequest(patchWhiteNoiseAudio, {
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
      title={data ? '编辑白噪音' : '新建白噪音'}
      trigger={
        <Button type={data ? 'link' : 'primary'} size={data ? 'small' : 'middle'}>
          {data ? '编辑' : '新建'}
        </Button>
      }
      drawerProps={{ width: md ? 520 : '100%', maskClosable: false, getContainer: undefined }}
      initialValues={{
        status: 1,
        type: WhiteNoiseAudioType.MATERIAL,
        titleEnUS: '',
        titleJaJP: '',
        titleKoKR: '',
        descEnUS: '',
        descJaJP: '',
        descKoKR: '',
      }}
      onVisibleChange={(visible) => {
        if (visible && data) {
          form.setFieldsValue({
            title: data.title,
            titleEnUS: data.titleEnUS,
            titleJaJP: data.titleJaJP,
            titleKoKR: data.titleKoKR,
            desc: data.desc,
            descEnUS: data.descEnUS,
            descJaJP: data.descJaJP,
            descKoKR: data.descKoKR,
            mixinfo: data.mixinfo,
            file: data.file ? [data.file] : [],
            pic: data.pic ? [data.pic] : [],
            type: data.type,
            tagUuid: (data.tags ?? []).find((tag) => tag.uuid)?.uuid,
            iconUuid: data.iconUuid,
            status: data.status,
          });
        }
        if (!visible) {
          form.resetFields();
        }
      }}
      onFinish={(values) => {
        // tagUuid 是表单单选字段，接口只认 tagUuids，避免多余字段被后端 whitelist 拒绝
        const { tagUuid, ...restValues } = values;
        const payload = {
          ...restValues,
          file: values.file?.[0],
          pic: values.pic?.[0],
          tagUuids: tagUuid ? [tagUuid] : [],
        } as PostWhiteNoiseAudioReq;
        // 官方/用户混音不适用图标、标签，避免隐藏字段的旧值被提交
        if (values.type !== WhiteNoiseAudioType.MATERIAL) {
          delete payload.tagUuids;
          delete payload.iconUuid;
        }
        const request = data ? patchRun(payload, data.uuid) : postRun(payload);
        return request.then(() => true).catch(() => false);
      }}
    >
      <ProFormText
        name="title"
        label="标题（中）"
        rules={[{ required: true, message: '请输入' }]}
      />
      <ProFormText name="titleEnUS" label="标题（英）" fieldProps={{ placeholder: '可选' }} />
      <ProFormText name="titleJaJP" label="标题（日）" fieldProps={{ placeholder: '可选' }} />
      <ProFormText name="titleKoKR" label="标题（韩）" fieldProps={{ placeholder: '可选' }} />
      <ProFormSelect
        name="type"
        label="类型"
        options={typeOptions}
        rules={[{ required: true, message: '请选择' }]}
      />
      <ProFormSelect
        name="status"
        label="状态"
        options={[
          { label: '启用', value: 1 },
          { label: '禁用', value: 0 },
        ]}
      />
      {isMaterial ? (
        <>
          <ProFormSelect name="iconUuid" label="图标" allowClear options={iconOptions} />
          <ProFormSelect
            name="tagUuid"
            label="标签"
            allowClear
            showSearch
            options={tagOptions}
          />
        </>
      ) : null}
      <Form.Item
        name="file"
        label="音频文件"
        rules={[{ required: true, type: 'array', message: '请选择' }]}
      >
        <FileUpload fileGroup="white-noise-audio" ext={['.flac', '.m4a', '.mp3', '.aac', '.wav']} />
      </Form.Item>
      <Form.Item name="pic" label="混音图片">
        <FileUpload
          fileGroup="white-noise-audio-pic"
          ext={['.jpg', '.jpeg', '.png', '.webp', '.gif']}
        />
      </Form.Item>
      <ProFormTextArea
        name="desc"
        label="描述（中）"
        fieldProps={{ autoSize: { minRows: 3 }, showCount: true, maxLength: 2000 }}
      />
      <ProFormTextArea
        name="descEnUS"
        label="描述（英）"
        fieldProps={{
          autoSize: { minRows: 2 },
          showCount: true,
          maxLength: 2000,
          placeholder: '可选',
        }}
      />
      <ProFormTextArea
        name="descJaJP"
        label="描述（日）"
        fieldProps={{
          autoSize: { minRows: 2 },
          showCount: true,
          maxLength: 2000,
          placeholder: '可选',
        }}
      />
      <ProFormTextArea
        name="descKoKR"
        label="描述（韩）"
        fieldProps={{
          autoSize: { minRows: 2 },
          showCount: true,
          maxLength: 2000,
          placeholder: '可选',
        }}
      />
      <ProFormTextArea
        name="mixinfo"
        label="混音信息"
        fieldProps={{ autoSize: { minRows: 3 }, showCount: true, maxLength: 5000 }}
      />
    </DrawerForm>
  );
};

const AudioList = () => {
  const actionRef = useRef<ActionType | undefined>(undefined);
  const [deleteLoading, setDeleteLoading] = useState<Record<string, boolean>>({});
  const [patchLoading, setPatchLoading] = useState<Record<string, boolean>>({});
  const handleDelete = (uuid: string) => {
    setDeleteLoading((prev) => ({ ...prev, [uuid]: true }));
    deleteWhiteNoiseAudio(uuid)
      .then(() => {
        message.success('删除成功');
        actionRef.current?.reload();
      })
      .finally(() => {
        setDeleteLoading((prev) => ({ ...prev, [uuid]: false }));
      });
  };
  const handlePatch = (status: 0 | 1, uuid: string) => {
    setPatchLoading((prev) => ({ ...prev, [uuid]: true }));
    patchWhiteNoiseAudio({ status }, uuid)
      .then(() => {
        message.success('操作成功');
        actionRef.current?.reload();
      })
      .finally(() => {
        setPatchLoading((prev) => ({ ...prev, [uuid]: false }));
      });
  };

  return (
    <ProTable<GetWhiteNoiseAudioRes, GetWhiteNoiseAudioReq>
      actionRef={actionRef}
      rowKey="uuid"
      pagination={tablePagination}
      toolBarRender={() => [<EditAudio key="add" reload={actionRef.current?.reload} />]}
      request={(params) =>
        getWhiteNoiseAudioIndex({
          pageIndex: params.current,
          pageSize: params.pageSize,
          title: params.title,
          type: params.type,
          status: params.status,
        }).then(pageToTable)
      }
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
          title: 'UUID',
          key: 'uuid',
          search: false,
          width: 220,
          render: (_, record) => <UuidCell uuid={record.uuid} />,
        },
        { align: 'left', title: '标题', dataIndex: 'title' },
        {
          align: 'center',
          title: '类型',
          dataIndex: 'type',
          valueEnum: { material: '素材', official: '官方混音', user: '用户混音' },
        },
        {
          align: 'center',
          title: '图片',
          dataIndex: 'pic',
          search: false,
          render: (_, record) => renderThumb(record.pic, 56),
        },
        {
          align: 'center',
          title: '音频',
          dataIndex: 'file',
          search: false,
          render: (_, record) => renderFileDownload(record.file),
        },
        {
          align: 'center',
          title: '标签',
          dataIndex: 'tags',
          search: false,
          render: (_, record) =>
            record.tags?.map((tag) => <Tag key={tag.uuid ?? tag.name}>{tag.name}</Tag>),
        },
        {
          align: 'center',
          title: '状态',
          dataIndex: 'status',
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
          title: '操作',
          valueType: 'option',
          width: 150,
          render: (_, record) => (
            <Space>
              <EditAudio data={record} reload={actionRef.current?.reload} />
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

interface TagFormData {
  nameZhCN: string;
  nameZhTW?: string;
  nameEnUS?: string;
  nameJaJP?: string;
  nameKoKR?: string;
  extraLangs?: { lang?: string; text?: string }[];
  sort: number;
  status: number;
}

const EditTag = ({ data, reload }: { data?: GetWhiteNoiseAudioTagRes; reload?: () => void }) => {
  const { md } = Grid.useBreakpoint();
  const [form] = Form.useForm<TagFormData>();
  const extraLangRows = Form.useWatch('extraLangs', { form, preserve: true });
  const usedLangs = new Set<string>([
    ...CORE_LANG_CODES,
    ...(extraLangRows ?? []).map((item) => item?.lang).filter((lang): lang is string => !!lang),
  ]);
  const { runAsync: postRun } = useRequest(postWhiteNoiseAudioTag, {
    manual: true,
    onSuccess: () => {
      message.success('操作成功');
      reload?.();
    },
  });
  const { runAsync: patchRun } = useRequest(patchWhiteNoiseAudioTag, {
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
      title={data ? '编辑标签' : '新建标签'}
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
      onFinish={(values: TagFormData) => {
        const extraName = (values.extraLangs ?? []).reduce<Record<string, string>>((acc, item) => {
          const lang = item?.lang?.trim();
          const text = item?.text?.trim();
          if (lang && text && !CORE_LANG_CODES.includes(lang)) {
            acc[lang] = text;
          }
          return acc;
        }, {});
        const payload: PostWhiteNoiseAudioTagReq = {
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

const renderBackfillItems = (items: { name: string; rowCount: number }[]) => (
  <div style={{ maxHeight: 120, overflow: 'auto' }}>
    {items.map((item) => (
      <div key={item.name}>{`${item.name}（${item.rowCount} 行）`}</div>
    ))}
  </div>
);

const BackfillTag = ({ reload }: { reload: () => void }) => {
  const [open, setOpen] = useState(false);
  const {
    data,
    loading,
    run: fetchPreview,
  } = useRequest(getWhiteNoiseAudioTagBackfillPreview, {
    manual: true,
  });
  const { runAsync: runBackfill, loading: submitting } = useRequest(
    postWhiteNoiseAudioTagBackfill,
    {
      manual: true,
    },
  );

  const openModal = () => {
    setOpen(true);
    fetchPreview();
  };

  const confirm = () => {
    runBackfill()
      .then((res) => {
        message.success(`回填完成，更新 ${res.updatedRows} 行`);
        reload();
        setOpen(false);
      })
      .catch(() => undefined);
  };

  const matched = data?.matched ?? [];
  const missing = data?.missing ?? [];
  const duplicates = data?.duplicates ?? [];
  const skipped = data?.skipped ?? [];
  const matchedRows = matched.reduce((sum, item) => sum + item.rowCount, 0);

  return (
    <>
      <Button icon={<SyncOutlined />} onClick={openModal}>
        回填
      </Button>
      <Modal
        open={open}
        title="回填旧标签引用"
        width={560}
        onCancel={() => setOpen(false)}
        onOk={confirm}
        okText="确认回填"
        confirmLoading={submitting}
        okButtonProps={{ disabled: loading || matched.length === 0 || duplicates.length > 0 }}
      >
        {loading ? (
          <div style={{ padding: '32px 0', textAlign: 'center' }}>
            <Spin />
          </div>
        ) : (
          <>
            <Descriptions column={2} size="small" bordered style={{ marginBottom: 12 }}>
              <Descriptions.Item label="关系表总行数">{data?.totalRows ?? 0}</Descriptions.Item>
              <Descriptions.Item label="已有 tag_uuid">{data?.filledRows ?? 0}</Descriptions.Item>
              <Descriptions.Item label="待回填行数">{data?.pendingRows ?? 0}</Descriptions.Item>
              <Descriptions.Item label="待回填名称数">{data?.distinctNames ?? 0}</Descriptions.Item>
            </Descriptions>
            {duplicates.length > 0 ? (
              <Alert
                type="error"
                showIcon
                style={{ marginBottom: 12 }}
                message={`存在 ${duplicates.length} 组同一音频下的重复同名标签，无法回填`}
                description={
                  <>
                    {renderBackfillItems(duplicates)}
                    <div>请先清理重复的关系行后再试。</div>
                  </>
                }
              />
            ) : null}
            {matched.length > 0 ? (
              <Alert
                type="info"
                showIcon
                style={{ marginBottom: 12 }}
                message={`可回填 ${matched.length} 个名称 / ${matchedRows} 行`}
                description={renderBackfillItems(matched)}
              />
            ) : null}
            {missing.length > 0 ? (
              <Alert
                type="warning"
                showIcon
                style={{ marginBottom: 12 }}
                message={`字典缺少 ${missing.length} 个名称，本次将跳过`}
                description={
                  <>
                    {renderBackfillItems(missing)}
                    <div>请先到标签字典中创建这些名称，再重新回填。</div>
                  </>
                }
              />
            ) : null}
            {skipped.length > 0 ? (
              <div style={{ color: 'rgba(0, 0, 0, 0.45)', fontSize: 12 }}>
                已跳过：{skipped.map((item) => `${item.name}（${item.rowCount} 行）`).join('、')}
              </div>
            ) : null}
            {!matched.length && !missing.length && !duplicates.length ? (
              <Alert type="success" showIcon message="没有需要回填的数据" />
            ) : null}
          </>
        )}
      </Modal>
    </>
  );
};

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

const renderLangName = (value?: string) => (value?.trim() ? value : '--');

const TagList = () => {
  const actionRef = useRef<ActionType | undefined>(undefined);
  const [deleteLoading, setDeleteLoading] = useState<Record<string, boolean>>({});
  const [patchLoading, setPatchLoading] = useState<Record<string, boolean>>({});
  const reloadTable = () => {
    actionRef.current?.reload();
  };
  const handleDelete = (uuid: string) => {
    setDeleteLoading((prev) => ({ ...prev, [uuid]: true }));
    deleteWhiteNoiseAudioTag(uuid)
      .then(() => {
        message.success('删除成功');
        reloadTable();
      })
      .finally(() => {
        setDeleteLoading((prev) => ({ ...prev, [uuid]: false }));
      });
  };
  const handlePatch = (status: 0 | 1, uuid: string) => {
    setPatchLoading((prev) => ({ ...prev, [uuid]: true }));
    patchWhiteNoiseAudioTag({ status }, uuid)
      .then(() => {
        message.success('操作成功');
        reloadTable();
      })
      .finally(() => {
        setPatchLoading((prev) => ({ ...prev, [uuid]: false }));
      });
  };

  return (
    <ProTable<GetWhiteNoiseAudioTagRes, GetWhiteNoiseAudioTagReq>
      actionRef={actionRef}
      rowKey="uuid"
      pagination={tablePagination}
      toolBarRender={() => [
        <EditTag key="add" reload={reloadTable} />,
        <BackfillTag key="backfill" reload={reloadTable} />,
      ]}
      request={(params) =>
        getWhiteNoiseAudioTagIndex({
          pageIndex: params.current,
          pageSize: params.pageSize,
          keyword: params.keyword,
          status: params.status,
        }).then(pageToTable)
      }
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
              <EditTag data={record} reload={reloadTable} />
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
    <Tabs
      items={[
        { key: 'audio', label: '音频列表', children: <AudioList /> },
        { key: 'tag', label: '标签管理', children: <TagList /> },
      ]}
    />
  </PageContainer>
);
