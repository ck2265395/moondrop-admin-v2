import { ConfigProvider, theme as antdTheme } from 'antd';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type PropsWithChildren,
  type ReactNode,
} from 'react';

export type ThemeMode = 'auto' | 'light' | 'dark';
export type ResolvedMode = 'light' | 'dark';

interface ThemeContextValue {
  mode: ThemeMode;
  resolvedMode: ResolvedMode;
  compact: boolean;
  colorPrimary: string;
  borderRadius: number;
  themePresetId: string;
  /** 当前预设对应的 Header 背景色（供 Layout 使用，有背景图时会被覆盖） */
  headerBgColor: string;
  setMode: (mode: ThemeMode) => void;
  setCompact: (compact: boolean) => void;
  setColorPrimary: (color: string) => void;
  setBorderRadius: (radius: number) => void;
  applyPreset: (id: string) => void;
}

const STORAGE_KEY = 'moondrop-admin-v2:theme';
export const COLOR_PRESETS = [
  '#1677ff',
  '#722ed1',
  '#eb2f96',
  '#fa541c',
  '#13c2c2',
  '#52c41a',
];

/**
 * 浅色模式内容区背景：中性灰，不带蓝调。
 * 原来的 #f0f2f5 偏蓝、和白卡片对比弱，整页容易显得发灰发蒙。
 */
export const BODY_BG_LIGHT = '#f5f7fa';

/** 全局字体栈：优先 Windows/macOS 自带的中英文清晰字体，避免整页文字发虚 */
export const APP_FONT_FAMILY =
  '"Segoe UI", "Microsoft YaHei UI", "Microsoft YaHei", "PingFang SC", Arial, sans-serif';

/**
 * 风格预设：每一组是一套主色 + 圆角 + 几个"改变整体氛围"的背景/边框 token。
 * 只定义浅色 token，antd darkAlgorithm 会自动反色适配暗色模式。
 * 用户切换预设后仍可单独调主色（ColorPicker）或圆角（Slider），
 * themeConfig.token 合并时 state 值覆盖预设值。
 */
export interface ThemePreset {
  id: string;
  nameKey: string;
  colorPrimary: string;
  borderRadius: number;
  /** Header 背景色（无背景图时使用），不同预设风格各异 */
  headerBgColor: string;
  colorBgLayout?: string;
  colorBorderSecondary?: string;
}

export const THEME_PRESETS: ThemePreset[] = [
  {
    id: 'classic',
    nameKey: 'settings.preset.classic',
    colorPrimary: '#1677ff',
    borderRadius: 6,
    headerBgColor: '#001529',
    colorBgLayout: BODY_BG_LIGHT,
  },
  {
    id: 'pristine',
    nameKey: 'settings.preset.pristine',
    colorPrimary: '#1f1f1f',
    borderRadius: 8,
    headerBgColor: '#111111',
    colorBgLayout: '#ffffff',
  },
  {
    id: 'smoke',
    nameKey: 'settings.preset.smoke',
    colorPrimary: '#4b5563',
    borderRadius: 4,
    headerBgColor: '#374151',
    colorBgLayout: '#f5f5f5',
  },
  {
    id: 'purpleMist',
    nameKey: 'settings.preset.purpleMist',
    colorPrimary: '#722ed1',
    borderRadius: 8,
    headerBgColor: '#2a1248',
    colorBgLayout: '#f9f0ff',
    colorBorderSecondary: '#efdbff',
  },
  {
    id: 'ember',
    nameKey: 'settings.preset.ember',
    colorPrimary: '#fa8c16',
    borderRadius: 6,
    headerBgColor: '#7a2f00',
    colorBgLayout: '#fff7e6',
  },
  {
    id: 'layuiClassic',
    nameKey: 'settings.preset.layuiClassic',
    colorPrimary: '#1abc9c',
    borderRadius: 2,
    headerBgColor: '#20222A',
    colorBgLayout: BODY_BG_LIGHT,
  },
];

function findPreset(id: string): ThemePreset {
  return THEME_PRESETS.find((p) => p.id === id) ?? THEME_PRESETS[0];
}

interface StoredTheme {
  mode: ThemeMode;
  compact: boolean;
  colorPrimary: string;
  borderRadius: number;
  themePresetId: string;
}

const FALLBACK: StoredTheme = {
  mode: 'auto',
  compact: false,
  colorPrimary: THEME_PRESETS[0].colorPrimary,
  borderRadius: THEME_PRESETS[0].borderRadius,
  themePresetId: THEME_PRESETS[0].id,
};

const MEDIA_QUERY = '(prefers-color-scheme: dark)';

function getSystemMode(): ResolvedMode {
  return window.matchMedia(MEDIA_QUERY).matches ? 'dark' : 'light';
}

function readStored(): StoredTheme {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return FALLBACK;
    const parsed = JSON.parse(raw) as Partial<StoredTheme>;
    const preset = findPreset(
      typeof parsed.themePresetId === 'string' ? parsed.themePresetId : '',
    );
    return {
      mode: parsed.mode === 'dark' || parsed.mode === 'light' ? parsed.mode : 'auto',
      compact: parsed.compact === true,
      colorPrimary:
        typeof parsed.colorPrimary === 'string' ? parsed.colorPrimary : preset.colorPrimary,
      borderRadius:
        typeof parsed.borderRadius === 'number' ? parsed.borderRadius : preset.borderRadius,
      themePresetId: preset.id,
    };
  } catch {
    return FALLBACK;
  }
}

const ThemeContext = createContext<ThemeContextValue>({
  mode: FALLBACK.mode,
  resolvedMode: 'light',
  compact: FALLBACK.compact,
  colorPrimary: FALLBACK.colorPrimary,
  borderRadius: FALLBACK.borderRadius,
  themePresetId: FALLBACK.themePresetId,
  headerBgColor: THEME_PRESETS[0].headerBgColor,
  setMode: () => {},
  setCompact: () => {},
  setColorPrimary: () => {},
  setBorderRadius: () => {},
  applyPreset: () => {},
});

export function useTheme() {
  return useContext(ThemeContext);
}

export function ThemeProvider({ children }: PropsWithChildren) {
  const [state, setState] = useState(readStored);
  // 跟随系统时的实际生效模式
  const [systemMode, setSystemMode] = useState<ResolvedMode>(getSystemMode);

  const setMode = useCallback((mode: ThemeMode) => {
    setState((prev) => ({ ...prev, mode }));
  }, []);

  const setCompact = useCallback((compact: boolean) => {
    setState((prev) => ({ ...prev, compact }));
  }, []);

  const setColorPrimary = useCallback((colorPrimary: string) => {
    setState((prev) => ({ ...prev, colorPrimary }));
  }, []);

  const setBorderRadius = useCallback((borderRadius: number) => {
    setState((prev) => ({ ...prev, borderRadius }));
  }, []);

  const applyPreset = useCallback((id: string) => {
    const preset = findPreset(id);
    setState((prev) => ({
      ...prev,
      themePresetId: preset.id,
      colorPrimary: preset.colorPrimary,
      borderRadius: preset.borderRadius,
    }));
  }, []);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state]);

  // 监听系统主题变化（mode 为 auto 时生效）
  useEffect(() => {
    const media = window.matchMedia(MEDIA_QUERY);
    const onChange = (e: MediaQueryListEvent) => setSystemMode(e.matches ? 'dark' : 'light');
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  const resolvedMode: ResolvedMode = state.mode === 'auto' ? systemMode : state.mode;

  const themeConfig = useMemo(() => {
    const preset = findPreset(state.themePresetId);
    const token: Record<string, unknown> = {
      fontFamily: APP_FONT_FAMILY,
      fontSize: 14,
    };
    // 预设风格 token 先铺底
    if (preset.colorBgLayout) token.colorBgLayout = preset.colorBgLayout;
    if (preset.colorBorderSecondary) token.colorBorderSecondary = preset.colorBorderSecondary;
    // state 里用户最后一次的值永远覆盖预设
    token.colorPrimary = state.colorPrimary;
    token.borderRadius = state.borderRadius;
    // 浅色下加深正文/次要文字与边框，缓解整页发灰、对比度低的问题
    if (resolvedMode !== 'dark') {
      token.colorText = '#1d293b';
      token.colorTextHeading = '#182230';
      token.colorTextSecondary = '#64748b';
      token.colorTextTertiary = '#758398';
      token.colorBorder = '#d6dfe9';
      if (!preset.colorBorderSecondary) token.colorBorderSecondary = '#e6ebf1';
    }
    return {
      algorithm: [
        resolvedMode === 'dark' ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm,
        ...(state.compact ? [antdTheme.compactAlgorithm] : []),
      ],
      token,
      components: {
        Layout: { headerHeight: 56, headerPadding: '0 16px' },
        Menu: {
          itemHeight: 44,
          itemBorderRadius: 6,
          // 左右间距由侧边栏容器统一控制（8px），菜单项本身不再额外缩进
          itemMarginInline: 0,
          // 180px 侧边栏内给「Dongle OTA配置」这类长菜单留出足够文字宽度
          itemPaddingInline: 12,
          iconMarginInlineEnd: 8,
          // 选中态跟随主色派生浅色底：浅色 10% 透明度，暗色 20%
          itemSelectedBg:
            resolvedMode === 'dark' ? `${state.colorPrimary}33` : `${state.colorPrimary}1a`,
          itemSelectedColor: state.colorPrimary,
        },
        // 按钮圆角比全局圆角小一档，视觉更利落；全局设为 0 时按钮同样保持直角
        Button: { borderRadius: Math.min(5, state.borderRadius) },
        Breadcrumb: {
          itemColor: resolvedMode === 'dark' ? 'rgba(255,255,255,0.55)' : '#64748b',
          lastItemColor: resolvedMode === 'dark' ? 'rgba(255,255,255,0.85)' : '#475569',
          linkColor: resolvedMode === 'dark' ? 'rgba(255,255,255,0.55)' : '#64748b',
          separatorColor: resolvedMode === 'dark' ? 'rgba(255,255,255,0.35)' : '#94a3b8',
          fontSize: 13,
        },
        Table: {
          headerBg: resolvedMode === 'dark' ? '#1d1d1d' : '#f6f8fb',
          headerColor: resolvedMode === 'dark' ? 'rgba(255,255,255,0.85)' : '#37465a',
          headerSplitColor: 'transparent',
          rowHoverBg: resolvedMode === 'dark' ? 'rgba(255,255,255,0.06)' : '#f5f9ff',
          cellPaddingBlock: 12,
          cellPaddingInline: 12,
        },
      },
    };
  }, [resolvedMode, state.compact, state.colorPrimary, state.borderRadius, state.themePresetId]);

  // 暗色下给 body 铺底色，避免弹层/路由切换露白
  useEffect(() => {
    document.body.style.background = resolvedMode === 'dark' ? '#0a0a0a' : BODY_BG_LIGHT;
  }, [resolvedMode]);

  // 输出少量颜色到 CSS 变量，供 global.less 的公共样式复用（跟随明暗主题切换）
  useEffect(() => {
    const style = document.documentElement.style;
    style.setProperty('--app-color-primary', state.colorPrimary);
    style.setProperty('--app-color-error', resolvedMode === 'dark' ? '#ff7875' : '#ff4d4f');
    if (resolvedMode === 'dark') {
      style.setProperty('--app-bg-layout', '#0a0a0a');
      style.setProperty('--app-bg-container', '#141414');
      style.setProperty('--app-border-secondary', 'rgba(255,255,255,0.08)');
      style.setProperty('--app-text-secondary', 'rgba(255,255,255,0.55)');
    } else {
      style.setProperty('--app-bg-layout', BODY_BG_LIGHT);
      style.setProperty('--app-bg-container', '#ffffff');
      style.setProperty('--app-border-secondary', '#e6ebf1');
      style.setProperty('--app-text-secondary', '#64748b');
    }
  }, [resolvedMode, state.colorPrimary]);

  // 从当前预设派生出 Header 背景色（无背景图时 Layout 用这个）
  const preset = findPreset(state.themePresetId);

  return (
    <ThemeContext.Provider
      value={{
        ...state,
        resolvedMode,
        headerBgColor: preset.headerBgColor,
        setMode,
        setCompact,
        setColorPrimary,
        setBorderRadius,
        applyPreset,
      }}
    >
      <ConfigProvider theme={themeConfig}>{children as ReactNode}</ConfigProvider>
    </ThemeContext.Provider>
  );
}
