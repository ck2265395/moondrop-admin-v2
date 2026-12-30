import { execSync } from 'node:child_process';
import { defineConfig } from 'umi';
import pkg from './package.json';

// 构建期注入的版本信息，供侧边栏版本入口与「更新记录」抽屉使用
const APP_VERSION = pkg.version;
const APP_COMMIT = (() => {
  try {
    return execSync('git rev-parse --short HEAD', { encoding: 'utf8' }).trim();
  } catch {
    return 'dev';
  }
})();
const APP_BUILD_TIME = new Date().toISOString();

export default defineConfig({
  antd: {},
  model: {},
  initialState: {},
  request: {},
  access: {},
  locale: {
    default: 'zh-CN',
    antd: true,
    baseNavigator: true,
    title: true,
  },
  routes: [
    { path: '/', redirect: '/dashboard' },
    { path: '/login', name: 'login.title', layout: false, component: './login' },
    { path: '/casdoor-callback', layout: false, component: './casdoor-callback' },
    { path: '/dashboard', name: 'menu.dashboard', component: './dashboard' },
    { path: '/product-manage', redirect: '/product' },
    { path: '/product', name: 'menu.product', component: './product' },
    { path: '/headphone-model', name: 'menu.headphoneModel', component: './headphone-model' },
    { path: '/app-resource', name: 'menu.appResource', component: './app-resource' },
    { path: '/firmware', redirect: '/app-upgrade' },
    { path: '/app-upgrade', name: 'menu.appUpgrade', component: './app-upgrade' },
    { path: '/ota-config', name: 'menu.otaConfig', component: './ota-config' },
    { path: '/dongle-ota-config', name: 'menu.dongleOtaConfig', component: './dongle-ota-config' },
    { path: '/audio-config', redirect: '/peq-config' },
    { path: '/peq-config', name: 'menu.peqConfig', component: './peq-config' },
    { path: '/peq-config-tags', name: 'menu.peqConfigTags', component: './peq-config-tags' },
    { path: '/peq-config-comment', name: 'menu.peqConfigComment', component: './peq-config-comment' },
    { path: '/microphone-adjust', name: 'menu.microphoneAdjust', component: './microphone-adjust' },
    { path: '/ref-response', name: 'menu.refResponse', component: './ref-response' },
    { path: '/freq-response', name: 'menu.freqResponse', component: './freq-response' },
    { path: '/response-lib', name: 'menu.responseLib', component: './response-lib' },
    { path: '/white-noise-audio', name: 'menu.whiteNoiseAudio', component: './white-noise-audio' },
    { path: '/virtual-sound-card', name: 'menu.virtualSoundCard', component: './virtual-sound-card' },
    { path: '/pchub-function-module', name: 'menu.pchubFunctionModule', component: './pchub-function-module' },
    { path: '/short-link', name: 'menu.shortLink', component: './short-link' },
    { path: '/huihifi', name: 'menu.huihifi', component: './huihifi' },
    { path: '/content', redirect: '/announcement' },
    { path: '/announcement', name: 'menu.announcement', component: './announcement' },
    { path: '/policy', name: 'menu.policy', component: './policy' },
    { path: '/protocol-v2', name: 'menu.protocolV2', component: './protocol-v2' },
    { path: '/global-config', name: 'menu.globalConfig', component: './global-config' },
    { path: '/promote-position', name: 'menu.promotePosition', component: './promote-position' },
    { path: '/promote', name: 'menu.promote', component: './promote' },
    { path: '/wallpaper', name: 'menu.wallpaper', component: './wallpaper' },
    { path: '/icon', name: 'menu.icon', component: './icon' },
    { path: '/profilepics', name: 'menu.profilepics', component: './profilepics' },
    { path: '/asset-storage', name: 'menu.assetStorage', component: './asset-storage' },
    { path: '/qa-category', name: 'menu.qaCategory', component: './qa-category' },
    { path: '/user-manage', redirect: '/user-account' },
    { path: '/user-account', name: 'menu.userAccount', component: './user-account' },
    { path: '/userFeedback', name: 'menu.userFeedback', component: './userFeedback' },
    { path: '/system-manage', redirect: '/admin' },
    { path: '/admin', name: 'menu.admin', component: './admin' },
    { path: '/system-info', name: 'menu.systemInfo', component: './system-info' },
    { path: '/system-config', name: 'menu.systemConfig', component: './system-config' },
    { path: '/operation-log', name: 'menu.operationLog', component: './operation-log' },
    { path: '/esa-cache', name: 'menu.esaCache', component: './esa-cache' },
    { path: '/login-log', name: 'menu.loginLog', component: './login-log' },
    {
      path: '/user-destroy-log',
      name: 'menu.userDestroyLog',
      component: './user-destroy-log',
    },
  ],
  proxy: {
    '/api': {
      target: 'http://127.0.0.1:5000',
      changeOrigin: true,
    },
  },
  npmClient: 'npm',
  mfsu: false,
  define: {
    ENV: {},
    'ENV.title': 'MOONDROP',
    'ENV.env': 'local',
    'ENV.casdoorEndpoint': 'https://auth.mdrop.co',
    'ENV.casdoorClientId': 'd374c2c5c4e4e419a0ed',
    // 本地 v1 独立 dev server 端口；线上同域根路径时用 /（见 .umirc.prod*.ts）
    'ENV.v1BaseUrl': 'http://localhost:11000',
    // 说明书动态跳转地址前缀，二维码 targetUrl 由它拼出
    'ENV.manualRedirectBase': 'https://cdn-service-dev.moondroplab.tech/m',
    // 版本信息（构建期写入，配合 scripts/gen-changelog.mjs 使用）
    'process.env.APP_VERSION': APP_VERSION,
    'process.env.APP_COMMIT': APP_COMMIT,
    'process.env.APP_BUILD_TIME': APP_BUILD_TIME,
  },
});
