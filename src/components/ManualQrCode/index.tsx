import { postManualShortLink } from '@/services/modules/short-link';
import { manualLanguages } from '@/utils/data';
import { Button, Checkbox, Drawer, Form, message, Select, Space, Tag } from 'antd';
import JSZip from 'jszip';
import QRCode from 'qrcode';
import { useMemo, useState } from 'react';

/** 说明书跳转地址：二维码内容固定为短链，后端 302 到当前 PDF，换文件后仍有效 */
const QR_MARGIN = 4;

type QrShape = 'square' | 'circle' | 'triangle';

const SHAPE_OPTIONS: { label: string; value: QrShape }[] = [
  { label: '正方形', value: 'square' },
  { label: '圆形', value: 'circle' },
  { label: '三角形', value: 'triangle' },
];

const FIXED_LANG_LABELS: Record<string, string> = {
  'zh-CN': '中文',
  'zh-TW': '繁体中文',
  'en-US': '英文',
  'ja-JP': '日文',
  'ko-KR': '韩文',
};

const LANG_ORDER = [
  'zh-CN',
  'zh-TW',
  'en-US',
  'ja-JP',
  'ko-KR',
  ...manualLanguages.map((item) => item.key),
];

/** 默认勾选：中、英、日、韩 */
const DEFAULT_LANGS = ['zh-CN', 'en-US', 'ja-JP', 'ko-KR'];

const safeFileName = (value: string) => value.replace(/[\\/:*?"<>|]/g, '_');

type Point = { x: number; y: number };

/** 圆角多边形路径，三角形用来自带圆角，避免尖角缩印后发毛 */
const roundedPolygonPath = (points: Point[], radius: number): string => {
  const total = points.length;
  const parts: string[] = [];
  for (let i = 0; i < total; i += 1) {
    const prev = points[(i + total - 1) % total];
    const cur = points[i];
    const next = points[(i + 1) % total];
    const v1 = { x: prev.x - cur.x, y: prev.y - cur.y };
    const v2 = { x: next.x - cur.x, y: next.y - cur.y };
    const len1 = Math.hypot(v1.x, v1.y);
    const len2 = Math.hypot(v2.x, v2.y);
    const angle = Math.acos((v1.x * v2.x + v1.y * v2.y) / (len1 * len2));
    const dist = radius / Math.tan(angle / 2);
    const enter = { x: cur.x + (v1.x / len1) * dist, y: cur.y + (v1.y / len1) * dist };
    const leave = { x: cur.x + (v2.x / len2) * dist, y: cur.y + (v2.y / len2) * dist };
    parts.push(`${i === 0 ? 'M' : 'L'}${enter.x.toFixed(2)} ${enter.y.toFixed(2)}`);
    parts.push(
      `Q${cur.x.toFixed(2)} ${cur.y.toFixed(2)} ${leave.x.toFixed(2)} ${leave.y.toFixed(2)}`,
    );
  }
  return `${parts.join('')}Z`;
};

/** 固定种子的伪随机，保证同一版本重复生成时纹理完全一致 */
const createSeededRandom = (seed: string) => {
  let state = 0;
  for (let i = 0; i < seed.length; i += 1) {
    state = (state * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
};

/**
 * 三角形二维码：二维码完整方形贴底居中，其余区域用同网格的伪随机模块填充，
 * 视觉上铺满整个三角形，同时二维码本体不裁切、保留静区，保证可扫
 */
const buildTriangleSvg = (qr: ReturnType<typeof QRCode.create>, size: number): string => {
  // 全部以「模块」为单位，网格坐标均为整数
  const border = 5;
  const inset = 1;
  const quiet = 1;
  const innerHeight = 100;
  const inradiusInner = innerHeight / 3;
  const inradiusOuter = inradiusInner + inset + border;
  const outerHeight = inradiusOuter * 3;
  const outerWidth = (outerHeight * 2) / Math.sqrt(3);
  const centerX = outerWidth / 2;
  const centroidY = (outerHeight * 2) / 3;

  const scaleContent = innerHeight / outerHeight;
  const innerApexY = centroidY * (1 - scaleContent);
  const innerBaseY = centroidY + (outerHeight - centroidY) * scaleContent;
  const innerHalfWidth = (outerWidth / 2) * scaleContent;

  const scaleBorder = (inradiusOuter - border / 2) / inradiusOuter;
  const borderApexY = centroidY * (1 - scaleBorder);
  const borderBaseY = centroidY + (outerHeight - centroidY) * scaleBorder;
  const borderHalfWidth = (outerWidth / 2) * scaleBorder;

  const qrLeft = Math.round(centerX - size / 2);
  const qrTop = Math.round(innerBaseY - 1.5 - size);
  const quietBox = {
    left: qrLeft - quiet,
    top: qrTop - quiet,
    right: qrLeft + size + quiet,
    bottom: qrTop + size + quiet,
  };

  const innerPoints: Point[] = [
    { x: centerX, y: innerApexY },
    { x: centerX + innerHalfWidth, y: innerBaseY },
    { x: centerX - innerHalfWidth, y: innerBaseY },
  ];
  const borderPoints: Point[] = [
    { x: centerX, y: borderApexY },
    { x: centerX + borderHalfWidth, y: borderBaseY },
    { x: centerX - borderHalfWidth, y: borderBaseY },
  ];
  const cornerRadius = outerWidth * 0.09;
  const clipId = `tri-clip-${size}`;

  // 内容区 = 圆角三角形内部，噪声模块先铺，再用二维码区域盖白并画真实模块
  const random = createSeededRandom('moondrop-triangle-qr');
  const noise: string[] = [];
  const startX = Math.floor(centerX - innerHalfWidth);
  const endX = Math.ceil(centerX + innerHalfWidth);
  const startY = Math.floor(innerApexY);
  const endY = Math.ceil(innerBaseY);
  for (let y = startY; y < endY; y += 1) {
    for (let x = startX; x < endX; x += 1) {
      const insideTriangle =
        y >= innerApexY &&
        y + 1 <= innerBaseY &&
        Math.abs(x + 0.5 - centerX) <= ((y + 1 - innerApexY) / innerHeight) * innerHalfWidth;
      if (!insideTriangle) continue;
      const inQuietBox =
        x + 1 > quietBox.left && x < quietBox.right && y + 1 > quietBox.top && y < quietBox.bottom;
      if (inQuietBox) continue;
      if (random() < 0.5) noise.push(`M${x} ${y}h1v1h-1z`);
    }
  }

  const qrCells: string[] = [];
  for (let row = 0; row < size; row += 1) {
    for (let col = 0; col < size; col += 1) {
      if (!qr.modules.data[row * size + col]) continue;
      qrCells.push(`M${qrLeft + col} ${qrTop + row}h1v1h-1z`);
    }
  }

  const padding = 2;
  const width = outerWidth + padding * 2;
  const height = outerHeight + padding * 2;
  const translate = `translate(${padding} ${padding})`;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width * 20}" height="${height * 20}" ` +
    `viewBox="0 0 ${width} ${height}">` +
    `<defs><clipPath id="${clipId}">` +
    `<path d="${roundedPolygonPath(
      innerPoints,
      cornerRadius * scaleContent,
    )}" /></clipPath></defs>` +
    `<g transform="${translate}">` +
    `<path d="${roundedPolygonPath(borderPoints, cornerRadius * scaleBorder)}" ` +
    `fill="#ffffff" stroke="#000000" stroke-width="${border}" stroke-linejoin="round" />` +
    `<g clip-path="url(#${clipId})" fill="#000000">` +
    `<path d="${noise.join('')}" />` +
    `<rect x="${qrLeft}" y="${qrTop}" width="${size}" height="${size}" fill="#ffffff" />` +
    `<path d="${qrCells.join('')}" />` +
    `</g></g></svg>`
  );
};

/**
 * 圆形二维码：模块渲染为圆点，定位图案改为同心圆靶心，
 * 方形二维码居中、四周空白用同网格噪点铺满，外圈圆环收边，整体呈圆形
 */
const buildCircleSvg = (qr: ReturnType<typeof QRCode.create>, size: number): string => {
  const center = size / 2;
  const contentRadius = (size * Math.SQRT2) / 2 + 1.5;
  const ringWidth = 1.6;
  const ringRadius = contentRadius + 0.4 + ringWidth / 2;
  const padding = 1.4;
  const extent = ringRadius + ringWidth / 2 + padding;
  const dotRadius = 0.43;
  // 方形外保留 1 个模块的静区，噪点从这里往外铺
  const quiet = 1;

  const finderOrigins = [
    { row: 0, col: 0 },
    { row: 0, col: size - 7 },
    { row: size - 7, col: 0 },
  ];
  const isFinder = (row: number, col: number) =>
    finderOrigins.some(
      (origin) =>
        row >= origin.row && row < origin.row + 7 && col >= origin.col && col < origin.col + 7,
    );

  const random = createSeededRandom('moondrop-circle-qr');
  const dots: string[] = [];
  const dot = (x: number, y: number) =>
    `<circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="${dotRadius}" />`;

  // 噪点：只补二维码方形与圆环之间的空白区域
  const gridStart = Math.floor(center - extent);
  const gridEnd = Math.ceil(center + extent);
  for (let row = gridStart; row < gridEnd; row += 1) {
    for (let col = gridStart; col < gridEnd; col += 1) {
      const x = col + 0.5;
      const y = row + 0.5;
      if (Math.hypot(x - center, y - center) > contentRadius - dotRadius) continue;
      const outsideSquare =
        col + 1 <= -quiet || col >= size + quiet || row + 1 <= -quiet || row >= size + quiet;
      if (!outsideSquare) continue;
      if (random() > 0.55) continue;
      dots.push(dot(x, y));
    }
  }

  // 数据模块
  for (let row = 0; row < size; row += 1) {
    for (let col = 0; col < size; col += 1) {
      if (!qr.modules.data[row * size + col]) continue;
      if (isFinder(row, col)) continue;
      dots.push(dot(col + 0.5, row + 0.5));
    }
  }

  // 定位点：外环 + 白色间隔 + 实心圆心，保持 1:1:3:1:1 比例便于识别
  const finders = finderOrigins
    .map(({ row, col }) => {
      const fx = col + 3.5;
      const fy = row + 3.5;
      return (
        `<circle cx="${fx}" cy="${fy}" r="3.5" fill="#ffffff" />` +
        `<circle cx="${fx}" cy="${fy}" r="3" fill="none" stroke="#000000" stroke-width="1" />` +
        `<circle cx="${fx}" cy="${fy}" r="1.5" fill="#000000" />`
      );
    })
    .join('');

  const svgSize = extent * 2;
  // 把以模块坐标为中心的圆形平移到画布中心
  const offset = extent - center;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${svgSize * 20}" height="${svgSize * 20}" ` +
    `viewBox="0 0 ${svgSize} ${svgSize}">` +
    `<rect width="${svgSize}" height="${svgSize}" fill="#ffffff" />` +
    `<g transform="translate(${offset} ${offset})">` +
    `<g fill="#000000">${dots.join('')}</g>` +
    finders +
    `<circle cx="${center}" cy="${center}" r="${ringRadius}" fill="none" ` +
    `stroke="#000000" stroke-width="${ringWidth}" />` +
    `</g></svg>`
  );
};

/**
 * 生成二维码 SVG：方形为完整二维码外套轮廓；圆形见 buildCircleSvg；
 * 三角形由 buildTriangleSvg 铺满模块纹理，二维码本体始终不裁切，保证可扫
 */
const buildQrSvg = (text: string, shape: QrShape): string => {
  const qr = QRCode.create(text, { errorCorrectionLevel: 'H' });
  const size = qr.modules.size;
  const codeSize = size + QR_MARGIN * 2;
  const cells: string[] = [];
  for (let row = 0; row < size; row += 1) {
    for (let col = 0; col < size; col += 1) {
      if (!qr.modules.data[row * size + col]) continue;
      cells.push(`<rect x="${col + QR_MARGIN}" y="${row + QR_MARGIN}" width="1" height="1" />`);
    }
  }
  const modules = `<g fill="#000000">${cells.join('')}</g>`;
  const wrapper = (width: number, height: number, content: string) =>
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width * 20}" height="${height * 20}" ` +
    `viewBox="0 0 ${width} ${height}">${content}</svg>`;

  if (shape === 'square') {
    return wrapper(
      codeSize,
      codeSize,
      `<rect width="${codeSize}" height="${codeSize}" fill="#ffffff" />${modules}`,
    );
  }

  if (shape === 'circle') {
    return buildCircleSvg(qr, size);
  }

  return buildTriangleSvg(qr, size);
};

const downloadBlob = (blob: Blob, filename: string) => {
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(objectUrl);
};

interface Props {
  uuid: string;
  model: string;
  manualI18n?: Record<string, string>;
}

/** 导出产品说明书二维码：按语言生成 SVG 并打包为 zip */
const ManualQrCode = ({ uuid, model, manualI18n }: Props) => {
  const [open, setOpen] = useState(false);
  const [langs, setLangs] = useState<string[]>([]);
  const [shape, setShape] = useState<QrShape>('square');
  const [generating, setGenerating] = useState(false);

  // 说明书可后补：语言列表固定展示全部，未上传说明书的语言同样可以生成二维码
  const allLangs = useMemo(() => [...new Set(LANG_ORDER)], []);
  const uploadedLangs = useMemo(
    () => new Set(Object.keys(manualI18n ?? {}).filter((key) => !!manualI18n?.[key])),
    [manualI18n],
  );

  const langLabel = (lang: string) =>
    FIXED_LANG_LABELS[lang] || manualLanguages.find((item) => item.key === lang)?.value || lang;

  const allChecked = langs.length > 0 && langs.length === allLangs.length;

  const openDrawer = () => {
    setLangs(DEFAULT_LANGS.filter((lang) => allLangs.includes(lang)));
    setShape('square');
    setOpen(true);
  };

  const handleConfirm = async () => {
    if (!langs.length) {
      message.warning('请选择语言');
      return;
    }
    setGenerating(true);
    try {
      const results = await Promise.all(
        langs.map((lang) =>
          postManualShortLink({
            productUuid: uuid,
            lang,
            targetUrl: `${ENV.manualRedirectBase}/${uuid}/${encodeURIComponent(lang)}`,
            title: `${model}-${langLabel(lang)}`,
          }).then((res) => ({ lang, shortUrl: res.shortUrl })),
        ),
      );
      const zip = new JSZip();
      results.forEach(({ lang, shortUrl }) => {
        zip.file(
          `${safeFileName(model)}-${safeFileName(langLabel(lang))}.svg`,
          buildQrSvg(shortUrl, shape),
        );
      });
      const blob = await zip.generateAsync({ type: 'blob' });
      downloadBlob(blob, `${safeFileName(model)}-说明书二维码.zip`);
      message.success('已生成压缩包');
      setOpen(false);
    } catch {
      message.error('二维码生成失败');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <>
      <Button type="link" size="small" onClick={openDrawer}>
        导出说明书二维码
      </Button>
      <Drawer
        open={open}
        width={420}
        title="导出说明书二维码"
        onClose={() => setOpen(false)}
        footer={
          <div style={{ textAlign: 'right' }}>
            <Button onClick={() => setOpen(false)}>取消</Button>
            <Button
              type="primary"
              loading={generating}
              disabled={!langs.length}
              style={{ marginLeft: 8 }}
              onClick={handleConfirm}
            >
              确定
            </Button>
          </div>
        }
      >
        <Form layout="vertical">
          <Form.Item label="选择语言" required>
            <Checkbox
              checked={allChecked}
              indeterminate={langs.length > 0 && !allChecked}
              onChange={(event) => setLangs(event.target.checked ? allLangs : [])}
            >
              全选
            </Checkbox>
            <Space direction="vertical" style={{ display: 'flex', marginTop: 8 }}>
              {allLangs.map((lang) => (
                <Checkbox
                  key={lang}
                  checked={langs.includes(lang)}
                  onChange={(event) =>
                    setLangs((current) =>
                      event.target.checked
                        ? [...current, lang]
                        : current.filter((item) => item !== lang),
                    )
                  }
                >
                  {langLabel(lang)}
                  <Tag
                    color={uploadedLangs.has(lang) ? 'green' : 'default'}
                    style={{ marginLeft: 8 }}
                  >
                    {uploadedLangs.has(lang) ? '已上传' : '未上传'}
                  </Tag>
                </Checkbox>
              ))}
            </Space>
          </Form.Item>
          <Form.Item label="二维码形状" required>
            <Select value={shape} options={SHAPE_OPTIONS} onChange={(value) => setShape(value)} />
          </Form.Item>
        </Form>
      </Drawer>
    </>
  );
};

export default ManualQrCode;
