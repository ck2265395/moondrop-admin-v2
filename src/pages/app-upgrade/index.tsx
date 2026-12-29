import FileUpload from '@/components/FileUpload';
import type {
  GetAppHotPatchAllReq,
  GetAppHotPatchAllRes,
  PatchAppHotPatchReq,
  PostAppHotPatchReq,
} from '@/services/modules/app-hot-patch';
import {
  deleteAppHotPatch,
  getAppHotPatchAll,
  HotPatchApplyMode,
  HotPatchType,
  patchAppHotPatch,
  postAppHotPatch,
} from '@/services/modules/app-hot-patch';
import type {
  GetAppUpgradeAllReq,
  GetAppUpgradeAllRes,
  PostAppUpgradeReq,
} from '@/services/modules/app-upgrade';
import {
  AppPlatform,
  AppRegion,
  deleteAppUpgrade,
  getAppUpgradeAll,
  patchAppUpgrade,
  postAppUpgrade,
} from '@/services/modules/app-upgrade';
import { listToTable, renderFileLink, renderIndex } from '@/utils/table';
import { formatFileSize } from '@/utils/utils';
import {
  EditOutlined,
  PlusOutlined,
  ReloadOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import {
  DrawerForm,
  ProFormDigit,
  ProFormSelect,
  ProFormText,
  ProFormTextArea,
} from '@ant-design/pro-components';
import { PageContainer, ProTable } from '@ant-design/pro-components';
import type { ActionType } from '@ant-design/pro-components';
import {
  Button,
  Form,
  Grid,
  Input,
  message,
  Popconfirm,
  Space,
  Switch,
  Tabs,
  Tag,
  Tooltip,
} from 'antd';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Md5ArrayBuffer } from './md5';

/** 计算文件的 MD5 哈希值（增量分块计算，支持大文件） */
function computeFileMd5(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunkSize = 2 * 1024 * 1024; // 每次读取 2MB
    const spark = new Md5ArrayBuffer();
    const reader = new FileReader();
    let currentChunk = 0;
    const chunks = Math.ceil(file.size / chunkSize);

    reader.onload = (e) => {
      if (e.target?.result) {
        spark.append(e.target.result as ArrayBuffer);
      }
      currentChunk++;
      if (currentChunk < chunks) {
        loadNext();
      } else {
        resolve(spark.end());
      }
    };
    reader.onerror = () => reject(reader.error);

    function loadNext() {
      const start = currentChunk * chunkSize;
      const end = Math.min(start + chunkSize, file.size);
      reader.readAsArrayBuffer(file.slice(start, end));
    }

    loadNext();
  });
}

const platformOptions = [
  { label: 'Windows', value: AppPlatform.WINDOWS },
  { label: 'macOS', value: AppPlatform.MAC },
  { label: 'Android', value: AppPlatform.ANDROID },
];

/** 热更新补丁目前只支持 Windows 渲染层 */
const hotPatchPlatformOptions = [{ label: 'Windows', value: AppPlatform.WINDOWS }];

const regionOptions = [
  { label: '国内', value: AppRegion.DOMESTIC },
  { label: '海外', value: AppRegion.OVERSEAS },
];

const patchTypeOptions = [{ label: '渲染层', value: HotPatchType.RENDERER }];

const statusOptions = [
  { label: '启用', value: 1 },
  { label: '禁用', value: 0 },
];

const applyModeOptions = [
  { label: '下次启动生效', value: HotPatchApplyMode.NEXT_LAUNCH },
  { label: '下载后提示刷新', value: HotPatchApplyMode.PROMPT },
];

const patchTypeLabels: Record<string, string> = {
  [HotPatchType.RENDERER]: '渲染层',
};

const applyModeLabels: Record<string, string> = {
  [HotPatchApplyMode.NEXT_LAUNCH]: '下次启动生效',
  [HotPatchApplyMode.PROMPT]: '下载后提示刷新',
};

/** 冲突分组配色：同一冲突组使用同一颜色 */
const CONFLICT_COLORS = ['red', 'blue', 'orange', 'purple', 'cyan', 'gold'];
const CONFLICT_LABELS = ['A', 'B', 'C', 'D', 'E', 'F'];

/** 比较两个版本号（与后端 compareVersion 保持一致），返回正数表示 v1 > v2 */
function compareVersion(v1: string, v2: string): number {
  const normalize = (version: string) =>
    version
      .split('-')
      .flatMap((segment) => segment.split('.'))
      .filter((segment) => segment.length > 0);
  const parts1 = normalize(v1);
  const parts2 = normalize(v2);
  const maxLength = Math.max(parts1.length, parts2.length);

  for (let i = 0; i < maxLength; i++) {
    const part1 = parts1[i] || '';
    const part2 = parts2[i] || '';
    const num1 = parseInt(part1, 10) || 0;
    const num2 = parseInt(part2, 10) || 0;
    if (num1 !== num2) return num1 > num2 ? 1 : -1;
    const str1 = part1.replace(/^\d+/, '');
    const str2 = part2.replace(/^\d+/, '');
    if (str1 !== str2) return str1 > str2 ? 1 : -1;
  }
  return 0;
}

/** 生效区间是否有交集：[minVersion, maxVersion)，maxVersion 为空表示无上限 */
const isVersionRangeOverlap = (a: GetAppHotPatchAllRes, b: GetAppHotPatchAllRes): boolean =>
  (!b.maxVersion || compareVersion(a.minVersion, b.maxVersion) < 0) &&
  (!a.maxVersion || compareVersion(b.minVersion, a.maxVersion) < 0);

/** 扩展条件归一化（键排序后序列化），仅条件一致时才可能命中同一批客户端 */
const normalizeConditions = (conditions?: Record<string, unknown>): string =>
  JSON.stringify(
    Object.keys(conditions ?? {})
      .sort()
      .map((key) => [key, (conditions ?? {})[key]]),
  );

interface ConflictInfo {
  /** 冲突分组下标，决定颜色 */
  groupIndex: number;
  /** 同组冲突的其它补丁序号 */
  patchVersions: number[];
}

/**
 * 计算补丁冲突分组：补丁类型、平台、地区、扩展条件一致且生效区间重叠的启用补丁视为冲突，
 * 冲突关系可传递（A 与 B 冲突、B 与 C 冲突则三者同组）
 */
const buildConflictMap = (list: GetAppHotPatchAllRes[]): Record<string, ConflictInfo> => {
  const candidates = list.filter((item) => item.status === 1);
  const parent = candidates.map((_, index) => index);
  const find = (index: number): number => {
    if (parent[index] === index) return index;
    parent[index] = find(parent[index]);
    return parent[index];
  };

  candidates.forEach((item, i) => {
    candidates.slice(i + 1).forEach((other, offset) => {
      const sameScope =
        item.patchType === other.patchType &&
        item.platform === other.platform &&
        item.region === other.region &&
        normalizeConditions(item.conditions) === normalizeConditions(other.conditions);
      if (!sameScope || !isVersionRangeOverlap(item, other)) return;
      const rootI = find(i);
      const rootJ = find(i + 1 + offset);
      if (rootI !== rootJ) parent[rootJ] = rootI;
    });
  });

  const groupIndexByRoot = new Map<number, number>();
  const result: Record<string, ConflictInfo> = {};

  candidates.forEach((item, index) => {
    const root = find(index);
    const members = candidates.filter((_, i) => find(i) === root);
    if (members.length < 2) return;
    if (!groupIndexByRoot.has(root)) groupIndexByRoot.set(root, groupIndexByRoot.size);
    result[item.uuid] = {
      groupIndex: groupIndexByRoot.get(root) ?? 0,
      patchVersions: members
        .filter((member) => member.uuid !== item.uuid)
        .map((member) => member.patchVersion),
    };
  });

  return result;
};

interface UpgradeFormData extends Omit<PostAppUpgradeReq, 'downloadUrl'> {
  downloadUrl: string[];
}

const EditUpgrade = ({
  data,
  reload,
  hideIcon,
}: {
  data?: GetAppUpgradeAllRes;
  reload?: () => void;
  /** 表格行内按钮不显示图标，工具栏新建按钮保留 */
  hideIcon?: boolean;
}) => {
  const [form] = Form.useForm<UpgradeFormData>();
  const [uploading, setUploading] = useState(false);
  const [displayFileSize, setDisplayFileSize] = useState<string | number>();
  const [displayFileMd5, setDisplayFileMd5] = useState<string>();
  const { md } = Grid.useBreakpoint();
  const drawerWidth = md ? 560 : '100%';

  const submitService = (action: Promise<unknown>) =>
    action.then(() => {
      message.success('操作成功');
      reload?.();
      return true;
    });

  /** 文件上传成功后自动计算 MD5 和 fileSize */
  const handleFileChange = async (file: File, _key: string) => {
    setUploading(true);
    try {
      // fileSize 直接从 File 对象获取
      form.setFieldsValue({ fileSize: file.size });
      setDisplayFileSize(file.size);
      // 计算 MD5
      const md5 = await computeFileMd5(file);
      form.setFieldsValue({ fileMd5: md5 });
      setDisplayFileMd5(md5);
    } catch (e) {
      message.warning('MD5 计算失败');
    } finally {
      setUploading(false);
    }
  };

  return (
    <DrawerForm<UpgradeFormData>
      form={form}
      layout="vertical"
      title={data ? '编辑应用更新' : '新建应用更新'}
      trigger={
        <Button
          // 行内编辑用轻量文字按钮，工具栏新建保留实心主色
          type={data && hideIcon ? 'link' : 'primary'}
          size={data && hideIcon ? 'small' : 'middle'}
          icon={hideIcon ? undefined : data ? <EditOutlined /> : <PlusOutlined />}
        >
          {data ? '编辑' : '新建'}
        </Button>
      }
      drawerProps={{ width: drawerWidth, maskClosable: false, getContainer: undefined }}
      initialValues={{
        platform: AppPlatform.WINDOWS,
        region: AppRegion.DOMESTIC,
        status: 1,
        forceUpdate: 0,
      }}
      onOpenChange={(visible) => {
        if (visible && data) {
          form.setFieldsValue({
            ...data,
            downloadUrl: data.downloadUrl ? [data.downloadUrl] : [],
          });
          setDisplayFileSize(data.fileSize);
          setDisplayFileMd5(data.fileMd5);
        }
        if (!visible) {
          form.resetFields();
          setDisplayFileSize(undefined);
          setDisplayFileMd5(undefined);
        }
      }}
      onFinish={(values) => {
        const payload: PostAppUpgradeReq = {
          ...values,
          version: values.version.trim(),
          downloadUrl: values.downloadUrl?.[0],
          fileSize: values.fileSize ? Number(values.fileSize) : undefined,
        };
        const request = data ? patchAppUpgrade(payload, data.uuid) : postAppUpgrade(payload);
        return submitService(request).catch(() => false);
      }}
    >
      <ProFormText
        name="version"
        label="版本号"
        rules={[
          { required: true, message: '请输入' },
          {
            pattern: /^[0-9A-Za-z._-]+$/,
            message: '版本号只能包含字母、数字、点（.）、下划线（_）和中划线（-）',
          },
        ]}
      />
      <ProFormSelect
        name="platform"
        label="平台"
        options={platformOptions}
        rules={[{ required: true, message: '请选择' }]}
      />
      <ProFormSelect name="region" label="地区" options={regionOptions} />
      <ProFormSelect
        name="status"
        label="状态"
        options={[
          { label: '启用', value: 1 },
          { label: '禁用', value: 0 },
        ]}
      />
      <ProFormSelect
        name="forceUpdate"
        label="是否强制更新"
        options={[
          { label: '否', value: 0 },
          { label: '是', value: 1 },
        ]}
      />
      <Form.Item
        name="downloadUrl"
        label="安装包"
        rules={[{ required: true, type: 'array', message: '请选择' }]}
      >
        <FileUpload
          fileGroup="app-upgrade-package"
          ext={['.exe', '.dmg', '.pkg', '.apk']}
          onFileChange={handleFileChange}
        />
      </Form.Item>
      <Form.Item label="文件大小（字节）" tooltip="上传文件后自动计算">
        <Form.Item name="fileSize" noStyle>
          <Input type="hidden" />
        </Form.Item>
        <span className="ant-form-text">{displayFileSize != null ? displayFileSize : '-'}</span>
      </Form.Item>
      <Form.Item label="文件 MD5" tooltip="上传文件后自动计算">
        <Form.Item name="fileMd5" noStyle>
          <Input type="hidden" />
        </Form.Item>
        <span className="ant-form-text">{displayFileMd5 || '-'}</span>
      </Form.Item>
      <ProFormTextArea
        name="releaseNotes"
        label="更新说明"
        fieldProps={{ autoSize: { minRows: 3 }, maxLength: 2000, showCount: true }}
      />
      <ProFormTextArea
        name="releaseNotes_enUS"
        label="更新说明（英文）"
        fieldProps={{ autoSize: { minRows: 3 }, maxLength: 2000, showCount: true }}
      />
      <ProFormTextArea
        name="releaseNotes_jaJP"
        label="更新说明（日文）"
        fieldProps={{ autoSize: { minRows: 3 }, maxLength: 2000, showCount: true }}
      />
      <ProFormTextArea
        name="releaseNotes_koKR"
        label="更新说明（韩文）"
        fieldProps={{ autoSize: { minRows: 3 }, maxLength: 2000, showCount: true }}
      />
    </DrawerForm>
  );
};

interface HotPatchFormData extends Omit<PostAppHotPatchReq, 'downloadUrl'> {
  downloadUrl: string[];
}

const EditHotPatch = ({
  data,
  reload,
  hideIcon,
  versionOptions,
}: {
  data?: GetAppHotPatchAllRes;
  reload?: () => void;
  hideIcon?: boolean;
  /** 适用主版本下拉，取自应用更新中 Windows 平台已启用的版本 */
  versionOptions: { label: string; value: string }[];
}) => {
  const [form] = Form.useForm<HotPatchFormData>();
  const [displayFileSize, setDisplayFileSize] = useState<string | number>();
  const [displayFileMd5, setDisplayFileMd5] = useState<string>();
  const { md } = Grid.useBreakpoint();
  const drawerWidth = md ? 560 : '100%';

  const submitService = (action: Promise<unknown>) =>
    action.then(() => {
      message.success('操作成功');
      reload?.();
      return true;
    });

  /** 文件上传成功后自动计算 MD5 和 fileSize */
  const handleFileChange = async (file: File) => {
    form.setFieldsValue({ fileSize: file.size });
    setDisplayFileSize(file.size);
    try {
      const md5 = await computeFileMd5(file);
      form.setFieldsValue({ fileMd5: md5 });
      setDisplayFileMd5(md5);
    } catch (e) {
      message.warning('MD5 计算失败');
    }
  };

  return (
    <DrawerForm<HotPatchFormData>
      form={form}
      layout="vertical"
      title={data ? '编辑热更新补丁' : '新建热更新补丁'}
      trigger={
        <Button
          // 行内编辑用轻量文字按钮，工具栏新建保留实心主色
          type={data && hideIcon ? 'link' : 'primary'}
          size={data && hideIcon ? 'small' : 'middle'}
          icon={hideIcon ? undefined : data ? <EditOutlined /> : <PlusOutlined />}
        >
          {data ? '编辑' : '新建'}
        </Button>
      }
      drawerProps={{ width: drawerWidth, maskClosable: false, getContainer: undefined }}
      initialValues={{
        patchType: HotPatchType.RENDERER,
        platform: AppPlatform.WINDOWS,
        region: AppRegion.DOMESTIC,
        patchVersion: 1,
        priority: 0,
        status: 1,
        applyMode: HotPatchApplyMode.NEXT_LAUNCH,
      }}
      onOpenChange={(visible) => {
        if (visible && data) {
          form.setFieldsValue({
            ...data,
            // 扩展匹配条件不在表单中编辑，不参与回填
            conditions: undefined,
            downloadUrl: data.downloadUrl ? [data.downloadUrl] : [],
          });
          setDisplayFileSize(data.fileSize);
          setDisplayFileMd5(data.fileMd5);
        }
        if (!visible) {
          form.resetFields();
          setDisplayFileSize(undefined);
          setDisplayFileMd5(undefined);
        }
      }}
      onFinish={(values) => {
        const payload: PostAppHotPatchReq = {
          ...values,
          downloadUrl: values.downloadUrl?.[0],
          // 上限允许留空表示无上限，需显式传空串以便编辑时能清空
          maxVersion: values.maxVersion ?? '',
          fileSize: values.fileSize ? Number(values.fileSize) : undefined,
        };
        const request = data ? patchAppHotPatch(payload, data.uuid) : postAppHotPatch(payload);
        return submitService(request).catch(() => false);
      }}
    >
      <ProFormSelect
        name="patchType"
        label="补丁类型"
        options={patchTypeOptions}
        rules={[{ required: true, message: '请选择' }]}
      />
      <ProFormSelect name="platform" label="平台" options={hotPatchPlatformOptions} disabled />
      <ProFormDigit
        name="patchVersion"
        label="补丁序号"
        tooltip="递增整数，越大越新；同类型同平台下不可重复"
        min={1}
        fieldProps={{ precision: 0 }}
        rules={[{ required: true, message: '请输入' }]}
      />
      <ProFormSelect
        name="minVersion"
        label="适用主版本下限（含）"
        options={versionOptions}
        placeholder="请选择"
        rules={[{ required: true, message: '请选择' }]}
      />
      <ProFormSelect
        name="maxVersion"
        label="适用主版本上限（不含）"
        options={versionOptions}
        placeholder="不选表示无上限"
        allowClear
      />
      <ProFormSelect name="status" label="状态" options={statusOptions} />
      <ProFormSelect name="applyMode" label="生效方式" options={applyModeOptions} />
      <Form.Item
        name="downloadUrl"
        label="补丁包"
        rules={[{ required: true, type: 'array', message: '请选择' }]}
      >
        <FileUpload
          fileGroup="app-upgrade-package"
          ext={['.exe', '.zip', '.7z', '.msi', '.pkg', '.asar']}
          onFileChange={handleFileChange}
        />
      </Form.Item>
      <Form.Item label="文件大小（字节）" tooltip="上传文件后自动计算">
        <Form.Item name="fileSize" noStyle>
          <Input type="hidden" />
        </Form.Item>
        <span className="ant-form-text">{displayFileSize != null ? displayFileSize : '-'}</span>
      </Form.Item>
      <Form.Item label="文件 MD5" tooltip="上传文件后自动计算">
        <Form.Item name="fileMd5" noStyle>
          <Input type="hidden" />
        </Form.Item>
        <span className="ant-form-text">{displayFileMd5 || '-'}</span>
      </Form.Item>
      <ProFormTextArea
        name="releaseNotes"
        label="更新说明"
        fieldProps={{ autoSize: { minRows: 3 }, maxLength: 2000, showCount: true }}
      />
      <ProFormTextArea
        name="releaseNotesEnUS"
        label="更新说明（英文）"
        fieldProps={{ autoSize: { minRows: 3 }, maxLength: 2000, showCount: true }}
      />
      <ProFormTextArea
        name="releaseNotesJaJP"
        label="更新说明（日文）"
        fieldProps={{ autoSize: { minRows: 3 }, maxLength: 2000, showCount: true }}
      />
      <ProFormTextArea
        name="releaseNotesKoKR"
        label="更新说明（韩文）"
        fieldProps={{ autoSize: { minRows: 3 }, maxLength: 2000, showCount: true }}
      />
    </DrawerForm>
  );
};

const HotPatchList = () => {
  const actionRef = useRef<ActionType | undefined>(undefined);
  const [patchLoading, setPatchLoading] = useState<Record<string, boolean>>({});
  const [deleteLoading, setDeleteLoading] = useState<Record<string, boolean>>({});
  const [versionOptions, setVersionOptions] = useState<{ label: string; value: string }[]>([]);
  const [patchList, setPatchList] = useState<GetAppHotPatchAllRes[]>([]);
  const { md } = Grid.useBreakpoint();

  // 冲突检测基于当前列表全量数据（列表不分页）
  const conflictMap = useMemo(() => buildConflictMap(patchList), [patchList]);

  // 适用主版本下拉：取应用更新中 Windows 平台已启用的版本，去重后作为选项
  useEffect(() => {
    getAppUpgradeAll({ platform: AppPlatform.WINDOWS, status: 1 }).then((list) => {
      setVersionOptions(
        Array.from(new Set(list.map((item) => item.version))).map((version) => ({
          label: version,
          value: version,
        })),
      );
    });
  }, []);

  const handlePatch = (opt: PatchAppHotPatchReq, uuid: string) => {
    setPatchLoading((prev) => ({ ...prev, [uuid]: true }));
    patchAppHotPatch(opt, uuid)
      .then(() => {
        message.success('操作成功');
        actionRef.current?.reload();
      })
      .finally(() => {
        setPatchLoading((prev) => ({ ...prev, [uuid]: false }));
      });
  };

  const handleDelete = (uuid: string) => {
    setDeleteLoading((prev) => ({ ...prev, [uuid]: true }));
    deleteAppHotPatch(uuid)
      .then(() => {
        message.success('删除成功');
        actionRef.current?.reload();
      })
      .finally(() => {
        setDeleteLoading((prev) => ({ ...prev, [uuid]: false }));
      });
  };

  return (
    <>
      <style>{`
        .hot-patch-conflict-0 > td { background-color: #fff1f0 !important; }
        .hot-patch-conflict-1 > td { background-color: #e6f4ff !important; }
        .hot-patch-conflict-2 > td { background-color: #fff7e6 !important; }
        .hot-patch-conflict-3 > td { background-color: #f9f0ff !important; }
        .hot-patch-conflict-4 > td { background-color: #e6fffb !important; }
        .hot-patch-conflict-5 > td { background-color: #fffbe6 !important; }
      `}</style>
      <ProTable<GetAppHotPatchAllRes, GetAppHotPatchAllReq>
        actionRef={actionRef}
        rowKey="uuid"
        rowClassName={(record) => {
          const conflict = conflictMap[record.uuid];
          if (!conflict) return '';
          return `hot-patch-conflict-${conflict.groupIndex % CONFLICT_COLORS.length}`;
        }}
        columnsState={{
          defaultValue: {
            createTime: { show: false },
            updateTime: { show: false },
          },
        }}
        pagination={false}
        search={{
          optionRender: (searchConfig) => [
            <Button
              key="reset"
              icon={<ReloadOutlined />}
              onClick={() => searchConfig?.form?.resetFields?.()}
            >
              重置
            </Button>,
            <Button
              key="submit"
              type="primary"
              icon={<SearchOutlined />}
              onClick={() => searchConfig?.form?.submit?.()}
            >
              查询
            </Button>,
          ],
        }}
        toolBarRender={() => [
          <EditHotPatch
            key="add"
            reload={actionRef.current?.reload}
            versionOptions={versionOptions}
          />,
        ]}
        request={async (params) => {
          const list = await getAppHotPatchAll({
            patchType: params.patchType,
            platform: params.platform,
            status: params.status,
          });
          setPatchList(list);
          return listToTable(list);
        }}
        columns={[
          {
            align: 'center',
            title: '序号',
            key: 'index',
            search: false,
            width: md ? 80 : 60,
            render: renderIndex,
          },
          {
            align: 'center',
            title: '补丁类型',
            dataIndex: 'patchType',
            valueEnum: patchTypeLabels,
          },
          {
            align: 'center',
            title: '平台',
            dataIndex: 'platform',
            valueEnum: { windows: 'Windows', mac: 'macOS', android: 'Android' },
          },
          {
            align: 'center',
            title: '补丁序号',
            dataIndex: 'patchVersion',
            width: 100,
            search: false,
          },
          {
            align: 'left',
            title: '适用版本区间',
            dataIndex: 'minVersion',
            search: false,
            render: (_, record) => `${record.minVersion} ~ ${record.maxVersion || '无上限'}`,
          },
          {
            align: 'center',
            title: '冲突',
            key: 'conflict',
            search: false,
            width: 100,
            render: (_, record) => {
              const conflict = conflictMap[record.uuid];
              if (!conflict) return null;
              return (
                <Tooltip
                  title={`与补丁序号 ${conflict.patchVersions.join('、')} 的适用版本区间重叠`}
                >
                  <Tag color={CONFLICT_COLORS[conflict.groupIndex % CONFLICT_COLORS.length]}>
                    {`冲突 ${CONFLICT_LABELS[conflict.groupIndex % CONFLICT_LABELS.length]}`}
                  </Tag>
                </Tooltip>
              );
            },
          },
          {
            align: 'center',
            title: '创建时间',
            dataIndex: 'createTime',
            width: 160,
            search: false,
            valueType: 'dateTime',
          },
          {
            align: 'left',
            title: '补丁包',
            dataIndex: 'downloadUrl',
            search: false,
            width: 240,
            // 只展示文件名，hover 显示完整路径
            render: (_, record) => renderFileLink(record.downloadUrl, true),
          },
          ...(md
            ? [
                {
                  align: 'right' as const,
                  title: '文件大小',
                  dataIndex: 'fileSize',
                  search: false,
                  width: 110,
                  render: (_: unknown, record: GetAppHotPatchAllRes) =>
                    formatFileSize(record.fileSize),
                },
                {
                  align: 'right' as const,
                  title: 'check下载',
                  dataIndex: 'downloadCountByCheck',
                  search: false,
                  width: 110,
                },
              ]
            : []),
          {
            align: 'center',
            title: '生效方式',
            dataIndex: 'applyMode',
            search: false,
            width: 150,
            render: (_, record) => applyModeLabels[record.applyMode] ?? record.applyMode,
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
                onChange={() => handlePatch({ status: record.status === 1 ? 0 : 1 }, record.uuid)}
              />
            ),
          },
          {
            align: 'center',
            title: '操作',
            valueType: 'option',
            width: md ? 120 : 100,
            render: (_, record) => (
              <Space size={4}>
                <EditHotPatch
                  data={record}
                  reload={actionRef.current?.reload}
                  versionOptions={versionOptions}
                  hideIcon
                />
                <Popconfirm title="确定删除吗?" onConfirm={() => handleDelete(record.uuid)}>
                  <Button type="link" danger size="small" loading={deleteLoading[record.uuid]}>
                    删除
                  </Button>
                </Popconfirm>
              </Space>
            ),
          },
        ]}
        scroll={{ x: 'max-content' }}
      />
    </>
  );
};

const UpgradeList = () => {
  const actionRef = useRef<ActionType | undefined>(undefined);
  const [patchLoading, setPatchLoading] = useState<Record<string, boolean>>({});
  const [deleteLoading, setDeleteLoading] = useState<Record<string, boolean>>({});
  const { md } = Grid.useBreakpoint();

  const handlePatch = (opt: Partial<PostAppUpgradeReq>, uuid: string) => {
    setPatchLoading((prev) => ({ ...prev, [uuid]: true }));
    patchAppUpgrade(opt, uuid)
      .then(() => {
        message.success('操作成功');
        actionRef.current?.reload();
      })
      .finally(() => {
        setPatchLoading((prev) => ({ ...prev, [uuid]: false }));
      });
  };

  const handleDelete = (uuid: string) => {
    setDeleteLoading((prev) => ({ ...prev, [uuid]: true }));
    deleteAppUpgrade(uuid)
      .then(() => {
        message.success('删除成功');
        actionRef.current?.reload();
      })
      .finally(() => {
        setDeleteLoading((prev) => ({ ...prev, [uuid]: false }));
      });
  };

  return (
    <ProTable<GetAppUpgradeAllRes, GetAppUpgradeAllReq>
      actionRef={actionRef}
      rowKey="uuid"
      columnsState={{
        defaultValue: {
          createTime: { show: false },
          updateTime: { show: false },
        },
      }}
      pagination={false}
      search={{
        optionRender: (searchConfig) => [
          <Button
            key="reset"
            icon={<ReloadOutlined />}
            onClick={() => searchConfig?.form?.resetFields?.()}
          >
            重置
          </Button>,
          <Button
            key="submit"
            type="primary"
            icon={<SearchOutlined />}
            onClick={() => searchConfig?.form?.submit?.()}
          >
            查询
          </Button>,
        ],
      }}
      toolBarRender={() => [<EditUpgrade key="add" reload={actionRef.current?.reload} />]}
      request={(params) =>
        getAppUpgradeAll({
          platform: params.platform,
          region: params.region,
          status: params.status,
        }).then(listToTable)
      }
      columns={[
        {
          align: 'center',
          title: '序号',
          key: 'index',
          search: false,
          width: md ? 80 : 60,
          render: renderIndex,
        },
        {
          align: 'center',
          title: '平台',
          dataIndex: 'platform',
          valueEnum: { windows: 'Windows', mac: 'macOS', android: 'Android' },
        },
        {
          align: 'center',
          title: '地区',
          dataIndex: 'region',
          valueEnum: { domestic: '国内', overseas: '海外' },
        },
        { align: 'left', title: '版本号', dataIndex: 'version', search: false },
        {
          align: 'center',
          title: '创建时间',
          dataIndex: 'createTime',
          width: 160,
          search: false,
          valueType: 'dateTime',
        },
        {
          align: 'center',
          title: '编辑时间',
          dataIndex: 'updateTime',
          width: 160,
          search: false,
          valueType: 'dateTime',
        },
        {
          align: 'left',
          title: '安装包',
          dataIndex: 'downloadUrl',
          search: false,
          width: 240,
          // 只展示文件名，hover 显示完整路径，避免长 key 撑爆列宽
          render: (_, record) => renderFileLink(record.downloadUrl, true),
        },
        ...(md
          ? [
              {
                align: 'right' as const,
                title: '文件大小',
                dataIndex: 'fileSize',
                search: false,
                width: 110,
                render: (_: unknown, record: GetAppUpgradeAllRes) =>
                  formatFileSize(record.fileSize),
              },
              {
                align: 'right' as const,
                title: 'check下载',
                dataIndex: 'downloadCountByCheck',
                search: false,
                width: 110,
              },
              {
                align: 'right' as const,
                title: 'latest下载',
                dataIndex: 'downloadCountByLatest',
                search: false,
                width: 110,
              },
            ]
          : []),
        {
          align: 'center',
          title: '强更',
          dataIndex: 'forceUpdate',
          search: false,
          render: (_, record) => (
            <Switch
              checked={record.forceUpdate === 1}
              loading={patchLoading[record.uuid]}
              onChange={() =>
                handlePatch({ forceUpdate: record.forceUpdate === 1 ? 0 : 1 }, record.uuid)
              }
            />
          ),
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
              onChange={() => handlePatch({ status: record.status === 1 ? 0 : 1 }, record.uuid)}
            />
          ),
        },
        {
          align: 'center',
          title: '操作',
          valueType: 'option',
          width: md ? 120 : 100,
          render: (_, record) => (
            <Space size={4}>
              <EditUpgrade data={record} reload={actionRef.current?.reload} hideIcon />
              <Popconfirm title="确定删除吗?" onConfirm={() => handleDelete(record.uuid)}>
                <Button type="link" danger size="small" loading={deleteLoading[record.uuid]}>
                  删除
                </Button>
              </Popconfirm>
            </Space>
          ),
        },
      ]}
      scroll={{ x: 'max-content' }}
    />
  );
};

export default () => {
  return (
    <PageContainer>
      <Tabs
        items={[
          { key: 'upgrade', label: '应用更新', children: <UpgradeList /> },
          { key: 'hot-patch', label: '热更新补丁', children: <HotPatchList /> },
        ]}
      />
    </PageContainer>
  );
};
