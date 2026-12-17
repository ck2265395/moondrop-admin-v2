import type { PageResult } from '@/interfaces/PageResult';
import { completeImgUrl, downloadFile } from '@/utils/utils';
import {
  CustomerServiceOutlined,
  FileExcelOutlined,
  FileOutlined,
  FilePdfOutlined,
  FileTextOutlined,
  FileUnknownOutlined,
  FileZipOutlined,
  VideoCameraOutlined,
} from '@ant-design/icons';
import { Image, Tooltip, Typography } from 'antd';

export const tablePagination = {
  showSizeChanger: true,
  pageSizeOptions: ['10', '20'],
  showTotal: (total: number, [start, end]: [number, number]) =>
    `第 ${start}-${end} 条/总共 ${total} 条`,
};

export const pageToTable = <T extends unknown>(res: PageResult<T>) => ({
  success: true,
  data: res.list,
  total: res.total,
});

export const listToTable = <T extends unknown>(res: T[]) => ({
  success: true,
  data: res,
});

export const renderIndex = (_: unknown, __: unknown, index: number) => index + 1;

export const renderFileLink = (value?: string, fileNameOnly = false) => {
  if (!value) {
    return '--';
  }
  const url = completeImgUrl(value);
  if (!fileNameOnly) {
    return (
      <Typography.Link href={url} target="_blank" rel="noreferrer" ellipsis>
        {value}
      </Typography.Link>
    );
  }
  // 文件名模式：只展示最后一段文件名，hover 用 Tooltip 展示完整路径
  return (
    <Tooltip title={value} placement="topLeft">
      <Typography.Link href={url} target="_blank" rel="noreferrer" ellipsis>
        {value.split('/').pop() || value}
      </Typography.Link>
    </Tooltip>
  );
};

/** 长链接列展示：保留头尾、中间省略，hover 展示完整地址 */
export const renderEllipsisLink = (value?: string, maxLength = 40) => {
  if (!value) {
    return '--';
  }
  const text =
    value.length > maxLength ? `${value.slice(0, maxLength - 16)}…${value.slice(-14)}` : value;
  return (
    <Tooltip title={value} placement="topLeft">
      <Typography.Link href={value} target="_blank" rel="noreferrer">
        {text}
      </Typography.Link>
    </Tooltip>
  );
};

/** 文件下载：展示对应类型的文件图标，点击以 blob 方式下载（避免 txt 等类型在浏览器直接预览） */
export const renderFileDownload = (value?: string) => {
  if (!value) {
    return '--';
  }
  return (
    <Tooltip title={`下载：${value}`}>
      <a onClick={() => downloadFile(completeImgUrl(value))}>{renderFileIcon(value, 24)}</a>
    </Tooltip>
  );
};

export const renderThumb = (value?: string, width = 72) => {
  if (!value) {
    return '--';
  }
  return (
    <Image
      src={completeImgUrl(value)}
      width={width}
      height={width}
      style={{ objectFit: 'cover' }}
    />
  );
};

// ===== 文件图标 =====
const IMAGE_EXTS = ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.svg', '.heic', '.bmp', '.ico'];
const VIDEO_EXTS = ['.mp4', '.webm', '.mov', '.avi', '.mkv'];
const AUDIO_EXTS = ['.mp3', '.wav', '.flac', '.m4a', '.aac', '.ogg'];
const ZIP_EXTS = ['.zip', '.rar', '.7z', '.gz', '.tar'];
const CODE_EXTS = ['.json', '.xml', '.yaml', '.yml', '.csv', '.txt', '.log'];
const FIRMWARE_EXTS = [
  '.bin',
  '.fot',
  '.ufw',
  '.hid',
  '.apk',
  '.exe',
  '.pkg',
  '.dmg',
  '.hex',
  '.fw',
];

export function getExt(fileNameOrKey: string): string {
  const name = fileNameOrKey || '';
  const dot = name.lastIndexOf('.');
  if (dot < 0) return '';
  return name.slice(dot).toLowerCase();
}

export function renderFileIcon(fileNameOrKey?: string, size = 48) {
  if (!fileNameOrKey) return '--';
  const ext = getExt(fileNameOrKey);

  if (IMAGE_EXTS.includes(ext)) {
    return (
      <img
        src={completeImgUrl(fileNameOrKey)}
        width={size}
        height={size}
        style={{ objectFit: 'cover', borderRadius: 4 }}
      />
    );
  }
  if (VIDEO_EXTS.includes(ext))
    return <VideoCameraOutlined style={{ fontSize: size, color: '#1677ff' }} />;
  if (AUDIO_EXTS.includes(ext))
    return <CustomerServiceOutlined style={{ fontSize: size, color: '#722ed1' }} />;
  if (ZIP_EXTS.includes(ext))
    return <FileZipOutlined style={{ fontSize: size, color: '#fa8c16' }} />;
  if (CODE_EXTS.includes(ext))
    return <FileTextOutlined style={{ fontSize: size, color: '#13c2c2' }} />;
  if (ext === '.pdf') return <FilePdfOutlined style={{ fontSize: size, color: '#f5222d' }} />;
  if (ext === '.xlsx' || ext === '.xls')
    return <FileExcelOutlined style={{ fontSize: size, color: '#52c41a' }} />;
  if (ext === '.doc' || ext === '.docx')
    return <FileTextOutlined style={{ fontSize: size, color: '#1677ff' }} />;
  if (FIRMWARE_EXTS.includes(ext))
    return <FileOutlined style={{ fontSize: size, color: '#8c8c8c' }} />;
  return <FileUnknownOutlined style={{ fontSize: size, color: '#8c8c8c' }} />;
}
