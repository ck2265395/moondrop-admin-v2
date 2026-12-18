import changelogJson from '@/assets/changelog.json';
import { Button, Drawer, Tooltip, theme } from 'antd';
import dayjs from 'dayjs';
import { useEffect, useState } from 'react';

interface ChangeNote {
  hash: string;
  date: string;
  type: string;
  scope: string;
  summary: string;
}

interface Release {
  version: string;
  date: string;
  tag: string;
  notes: ChangeNote[];
}

interface Changelog {
  version: string;
  releases: Release[];
  /** 以下字段由 .umirc.ts 注入，JSON 中可能不存在 */
  commit?: string;
  buildTime?: string;
}

/** 记录用户已查看过的版本，用于"有新记录"小红点 */
const SEEN_VERSION_KEY = 'moondrop_admin_seen_version';
/** 抽屉里最多展示几个版本 */
const MAX_RELEASES = 5;

const changelog = changelogJson as Changelog;

const TYPE_META: Record<string, { label: string; color: string; background: string; border: string }> = {
  feat: { label: '新增', color: '#175cd3', background: '#eff8ff', border: '#b2ddff' },
  fix: { label: '修复', color: '#b42318', background: '#fef3f2', border: '#fecdca' },
  perf: { label: '优化', color: '#5925dc', background: '#f4f3ff', border: '#d9d6fe' },
  other: { label: '其他', color: '#475467', background: '#f2f4f7', border: '#e4e7ec' },
};

const getTypeMeta = (type: string) => TYPE_META[type] ?? TYPE_META.other;

interface VersionBadgeProps {
  /** 侧边栏折叠时只显示状态点 */
  collapsed?: boolean;
}

const VersionBadge = ({ collapsed = false }: VersionBadgeProps) => {
  const { token } = theme.useToken();
  const [open, setOpen] = useState(false);
  const [hasNew, setHasNew] = useState(false);

  const version = process.env.APP_VERSION ? `v${process.env.APP_VERSION}` : changelog.version;
  const commit = process.env.APP_COMMIT || changelog.commit || '';
  const buildTime = process.env.APP_BUILD_TIME || changelog.buildTime || '';
  const releases = changelog.releases.slice(0, MAX_RELEASES);

  useEffect(() => {
    try {
      setHasNew(localStorage.getItem(SEEN_VERSION_KEY) !== version);
    } catch {
      setHasNew(false);
    }
  }, [version]);

  const handleOpen = () => {
    setOpen(true);
    setHasNew(false);
    try {
      localStorage.setItem(SEEN_VERSION_KEY, version);
    } catch {
      // 隐私模式下 localStorage 不可用，忽略即可
    }
  };

  const dotColor = hasNew ? '#f04438' : '#12b76a';
  const dot = (
    <span
      style={{
        width: 6,
        height: 6,
        borderRadius: '50%',
        background: dotColor,
        boxShadow: `0 0 0 3px ${hasNew ? 'rgba(240, 68, 56, 0.12)' : 'rgba(18, 183, 106, 0.12)'}`,
        flexShrink: 0,
      }}
    />
  );

  return (
    <>
      <Tooltip title={collapsed ? `${version} · 更新记录` : ''} placement="right">
        <Button
          type="text"
          size="small"
          block
          onClick={handleOpen}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: collapsed ? 'center' : 'flex-start',
            gap: 8,
            height: 32,
            paddingInline: collapsed ? 0 : 8,
            color: token.colorTextTertiary,
            fontSize: 12,
          }}
        >
          {dot}
          {collapsed ? null : <span>{version}</span>}
          {collapsed ? null : (
            <span style={{ marginLeft: 'auto', opacity: 0.72 }}>更新记录</span>
          )}
        </Button>
      </Tooltip>

      <Drawer
        title="更新记录"
        width={480}
        open={open}
        onClose={() => setOpen(false)}
        styles={{ body: { padding: '16px 24px 24px' } }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 8,
            fontSize: 12,
            color: token.colorTextSecondary,
            marginBottom: 20,
          }}
        >
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              height: 24,
              paddingInline: 8,
              borderRadius: 4,
              background: token.colorPrimaryBg,
              color: token.colorPrimary,
              fontWeight: 500,
            }}
          >
            当前部署 {version}
          </span>
          {commit ? (
            <span
              style={{
                fontFamily: 'Consolas, "JetBrains Mono", monospace',
                color: token.colorTextSecondary,
              }}
            >
              commit {commit}
            </span>
          ) : null}
          {buildTime ? <span>构建于 {dayjs(buildTime).format('YYYY-MM-DD HH:mm')}</span> : null}
        </div>

        {releases.length === 0 ? (
          <div style={{ color: token.colorTextTertiary, fontSize: 13, lineHeight: 1.8 }}>
            暂无更新记录。
          </div>
        ) : (
          releases.map((release, releaseIndex) => (
            <div
              key={release.version}
              style={{
                position: 'relative',
                paddingLeft: 18,
                paddingBottom: releaseIndex === releases.length - 1 ? 0 : 22,
              }}
            >
              {/* 时间线竖线 */}
              {releaseIndex === releases.length - 1 ? null : (
                <span
                  style={{
                    position: 'absolute',
                    left: 3,
                    top: 10,
                    bottom: 0,
                    width: 1,
                    background: token.colorBorderSecondary,
                  }}
                />
              )}
              {/* 时间线圆点 */}
              <span
                style={{
                  position: 'absolute',
                  left: 0,
                  top: 6,
                  width: 7,
                  height: 7,
                  borderRadius: '50%',
                  background: releaseIndex === 0 ? token.colorPrimary : token.colorBgContainer,
                  border: `2px solid ${releaseIndex === 0 ? token.colorPrimary : token.colorBorder}`,
                  boxShadow:
                    releaseIndex === 0 ? `0 0 0 3px ${token.colorPrimaryBg}` : undefined,
                }}
              />

              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 14, fontWeight: 600, color: token.colorTextHeading }}>
                  {release.version}
                </span>
                {release.date ? (
                  <span style={{ fontSize: 12, color: token.colorTextTertiary }}>
                    {release.date}
                  </span>
                ) : null}
                {releaseIndex === 0 ? (
                  <span
                    style={{
                      height: 20,
                      lineHeight: '18px',
                      paddingInline: 6,
                      borderRadius: 4,
                      fontSize: 11,
                      color: '#027a48',
                      background: '#ecfdf3',
                      border: '1px solid #abefc6',
                    }}
                  >
                    当前
                  </span>
                ) : null}
              </div>

              {release.notes.length === 0 ? (
                <div style={{ marginTop: 8, fontSize: 13, color: token.colorTextTertiary }}>
                  本版本无对外变更
                </div>
              ) : (
                <ul style={{ listStyle: 'none', margin: '10px 0 0', padding: 0 }}>
                  {release.notes.map((note) => {
                    const meta = getTypeMeta(note.type);
                    return (
                      <li
                        key={`${release.version}-${note.hash}`}
                        style={{
                          display: 'flex',
                          alignItems: 'flex-start',
                          gap: 8,
                          fontSize: 13,
                          lineHeight: 1.6,
                          color: token.colorText,
                          marginBottom: 8,
                        }}
                      >
                        <span
                          style={{
                            flexShrink: 0,
                            height: 20,
                            lineHeight: '18px',
                            paddingInline: 6,
                            borderRadius: 4,
                            fontSize: 11,
                            marginTop: 1,
                            color: meta.color,
                            background: meta.background,
                            border: `1px solid ${meta.border}`,
                          }}
                        >
                          {meta.label}
                        </span>
                        <span style={{ minWidth: 0, wordBreak: 'break-word' }}>
                          {note.scope ? (
                            <span style={{ color: token.colorTextSecondary }}>{note.scope}：</span>
                          ) : null}
                          {note.summary}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          ))
        )}
      </Drawer>
    </>
  );
};

export default VersionBadge;
