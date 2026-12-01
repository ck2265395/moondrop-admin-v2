import enumeration from '@/utils/enumeration';

export const NULL_UUID = '00000000-0000-0000-0000-000000000000';

// 除中/英/日/韩外，支持的其他语言映射（与后端 SUPPORTED_LANGUAGES 保持一致）
export const manualLanguages = [
  { key: 'zh-TW', value: '繁体中文' },
  { key: 'bo-CN', value: '藏语' },
  { key: 'ug-CN', value: '维吾尔语' },
  { key: 'pt-PT', value: '葡萄牙语' },
  { key: 'pt-BR', value: '葡萄牙语（巴西）' },
  { key: 'tr-TR', value: '土耳其语' },
  { key: 'es-ES', value: '西班牙语' },
  { key: 'es-419', value: '西班牙语（拉丁美洲）' },
  { key: 'de-DE', value: '德语' },
  { key: 'fr-FR', value: '法语' },
  { key: 'it-IT', value: '意大利语' },
  { key: 'ru-RU', value: '俄语' },
  { key: 'vi-VN', value: '越南语' },
  { key: 'fil-PH', value: '菲律宾语' },
  { key: 'id-ID', value: '印尼语' },
  { key: 'ko-KR', value: '韩语' },
  { key: 'ar-SA', value: '阿拉伯语' },
  { key: 'uk-UA', value: '乌克兰语' },
  { key: 'th-TH', value: '泰语' },
  { key: 'nl-NL', value: '荷兰语' },
  { key: 'pl-PL', value: '波兰语' },
  { key: 'sv-SE', value: '瑞典语' },
  { key: 'da-DK', value: '丹麦语' },
  { key: 'fi-FI', value: '芬兰语' },
  { key: 'nb-NO', value: '挪威语' },
  { key: 'cs-CZ', value: '捷克语' },
  { key: 'el-GR', value: '希腊语' },
  { key: 'he-IL', value: '希伯来语' },
  { key: 'hi-IN', value: '印地语' },
  { key: 'ta-IN', value: '泰米尔语' },
  { key: 'ms-MY', value: '马来语' },
  { key: 'bn-BD', value: '孟加拉语' },
  { key: 'fa-IR', value: '波斯语' },
  { key: 'hu-HU', value: '匈牙利语' },
  { key: 'ro-RO', value: '罗马尼亚语' },
  { key: 'sk-SK', value: '斯洛伐克语' },
  { key: 'bg-BG', value: '保加利亚语' },
  { key: 'hr-HR', value: '克罗地亚语' },
  { key: 'sr-RS', value: '塞尔维亚语' },
  { key: 'lt-LT', value: '立陶宛语' },
] as const;

export enum OtaConfigType {
  CATEGORY = 'CATEGORY',
  CONFIG = 'CONFIG',
}

export enum DeviceType {
  USB = 'USB',
  BT = 'BT',
  WIRED = 'WIRED',
}

export enum PeqType {
  OFFICIAL = 'OFFICIAL',
  USER = 'USER',
  STAR = 'STAR',
  PRIVATE = 'PRIVATE',
}

export const otaConfigType = enumeration<OtaConfigType>(OtaConfigType, {
  [OtaConfigType.CATEGORY]: '分类',
  [OtaConfigType.CONFIG]: '配置项',
});

export const deviceType = enumeration<DeviceType>(DeviceType, {
  [DeviceType.USB]: 'USB',
  [DeviceType.BT]: '蓝牙',
  [DeviceType.WIRED]: '有线',
});

export const peqType = enumeration<PeqType>(PeqType, {
  [PeqType.OFFICIAL]: '官方',
  [PeqType.USER]: '用户配置',
  [PeqType.STAR]: '精选',
  [PeqType.PRIVATE]: '私有',
});

export enum PromoteType {
  Linking = 'Linking',
}

export const promoteType = enumeration<PromoteType>(PromoteType, {
  [PromoteType.Linking]: '外部网页打开',
});
