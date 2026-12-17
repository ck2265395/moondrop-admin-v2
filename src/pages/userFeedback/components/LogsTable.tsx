import type { ProColumns } from '@ant-design/pro-components';
import { ProTable } from '@ant-design/pro-components';
import { Button, Typography } from 'antd';

import type { FeedbackLogAdminItem } from '@/services/modules/user-feedback';
import { getFeedbackLogDownloadUrl, getFeedbackLogs } from '@/services/modules/user-feedback';
import { pageToTable, tablePagination } from '@/utils/table';
import { downloadFile } from '@/utils/utils';

const formatFileSize = (size?: number) => {
  if (!size) return '未知大小';
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / 1024 / 1024).toFixed(1)} MB`;
};

const columns: ProColumns<FeedbackLogAdminItem>[] = [
  {
    title: '反馈内容',
    dataIndex: 'feedbackContent',
    width: 400,
    render: (_, record) => (
      <div style={{ whiteSpace: 'pre-line', wordBreak: 'break-word', maxWidth: 400 }}>
        {record.feedbackContent || '--'}
      </div>
    ),
  },
  {
    title: '反馈UUID',
    dataIndex: 'feedbackUuid',
    width: 300,
    copyable: true,
    ellipsis: true,
  },
  {
    title: '文件名',
    dataIndex: 'fileName',
    width: 220,
    copyable: true,
    ellipsis: true,
  },
  {
    title: '大小',
    dataIndex: 'fileSize',
    width: 100,
    align: 'center',
    render: (_, record) => formatFileSize(record.fileSize),
  },
  {
    title: '登记时间',
    dataIndex: 'createTime',
    width: 170,
    align: 'center',
    valueType: 'dateTime',
  },
  {
    title: '操作',
    key: 'option',
    valueType: 'option',
    width: 100,
    align: 'center',
    render: (_, record) =>
      record.fileExpired ? (
        <Typography.Text type="secondary">已清理</Typography.Text>
      ) : (
        <Button
          type="link"
          size="small"
          onClick={async () => {
            try {
              const { url } = await getFeedbackLogDownloadUrl(record.uuid);
              downloadFile(url, record.fileName);
            } catch {
              // 错误提示由 request 拦截器统一弹出
            }
          }}
        >
          下载
        </Button>
      ),
  },
];

export default function LogsTable() {
  return (
    <ProTable<FeedbackLogAdminItem>
      rowKey="uuid"
      search={false}
      columns={columns}
      pagination={tablePagination}
      scroll={{ x: 'max-content' }}
      request={async (params) => {
        const res = await getFeedbackLogs({
          pageIndex: params.current,
          pageSize: params.pageSize,
        });
        return pageToTable(res);
      }}
    />
  );
}
