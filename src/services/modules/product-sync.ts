import request from '../request';

export interface ProductSyncFieldDiff {
  key: string;
  label: string;
  local: string;
  peer: string;
}

export interface ProductSyncRelationItem {
  uuid: string;
  model: string;
  name: string;
  peerExists: boolean;
  /** 对端是否存在该关联行（产品存在但关联行缺失时推送补写） */
  peerRelationExists: boolean;
  /** 推送时跳过该条关联的原因，不跳过则为空 */
  skipReason?: string;
}

export interface ProductSyncOtaConfigItem {
  uuid: string;
  name: string;
  version: string;
  /** missing-对端不存在（推送时写入）；exists-对端已存在（跳过，不覆盖） */
  peerStatus: 'missing' | 'exists';
  fieldDiffs: ProductSyncFieldDiff[];
  /** 对端缺失时是否可同步（功能配置/功能模块对端均已存在时为 true；已存在时为 false） */
  syncable: boolean;
  /** 对端缺少的功能配置（按 uri 比对） */
  missingFunctions: { uri: string; name: string }[];
  /** 对端缺少的PCHUB功能模块（按 uuid 比对） */
  missingModules: { uuid: string; name: string }[];
}

export interface ProductSyncCompareItem {
  uuid: string;
  model: string;
  name: string;
  peerStatus: 'missing' | 'exists' | 'model_conflict';
  modelConflictUuid?: string;
  /** 对端已存在产品时，配置同步的目标产品uuid */
  peerProductUuid?: string;
  /** 对端已存在产品时的基本信息 */
  peerProduct?: { uuid: string; model: string; name: string };
  /** 同型号冲突时对端产品已有的OTA配置 */
  peerOtaConfigs?: { uuid: string; name: string; version: string }[];
  /** 同型号冲突时对端产品已有的Dongle配置 */
  peerDongleConfigs?: { uuid: string; name: string; version: string }[];
  productFieldDiffs: ProductSyncFieldDiff[];
  chip: {
    status: 'match' | 'missing' | 'diff' | 'name_conflict';
    localName: string;
    peerName: string;
    missingAncestors: { uuid: string; name: string }[];
    /** name_conflict 时对端同名但uuid不同的芯片节点（产品跳过同步） */
    nameConflicts: { name: string; peerUuid: string }[];
  };
  sku: {
    localCount: number;
    codes: string[];
  };
  productRelations: ProductSyncRelationItem[];
  otaRelations: ProductSyncRelationItem[];
  otaConfigs: ProductSyncOtaConfigItem[];
  dongleConfigs: ProductSyncOtaConfigItem[];
  canSync: boolean;
  warnings: string[];
}

export interface PostProductSyncCompareReq {
  uuids: string[];
}

export interface PostProductSyncCompareRes {
  peerConfigured: boolean;
  /** 对端平台名称（PEER_NAME） */
  peerName: string;
  items: ProductSyncCompareItem[];
}

export interface GetProductSyncStatusRes {
  /** 是否启用推送（env 对端库配置齐全 且 系统配置 peer_sync.enabled 开启） */
  enabled: boolean;
  /** 对端平台名称（PEER_NAME） */
  name: string;
}

export interface PostProductSyncPushReq extends PostProductSyncCompareReq {
  /** 对端已存在产品时勾选同步的OTA配置uuid列表 */
  selectedOtaConfigUuids?: string[];
  /** 对端已存在产品时勾选同步的Dongle配置uuid列表 */
  selectedDongleConfigUuids?: string[];
}

export interface PostProductSyncPushRes {
  pushed: number;
  pushedOtaConfigs: number;
  pushedDongleConfigs: number;
  skippedRelations: number;
  /** 跳过的OTA功能配置关联条数（对端缺少对应uri的功能配置） */
  skippedOtaResources: number;
  /** 按对端同uri资源uuid写入的功能配置关联条数 */
  relatedPeerResources: number;
  /** 未推送的产品（型号+原因） */
  skippedProducts: string[];
  /** 产品本体未推送、仅同步了OTA/Dongle配置的产品（型号） */
  configOnlyProducts: string[];
}

/** 查询推送能力状态（是否启用 + 对端平台名称） */
export const getProductSyncStatus = (): Promise<GetProductSyncStatusRes> =>
  request({
    method: 'GET',
    url: '/api/v1/admin/products-sync/status',
  });

/** 与对端数据库对比勾选的产品数据 */
export const postProductSyncCompare = (
  data: PostProductSyncCompareReq,
): Promise<PostProductSyncCompareRes> =>
  request({
    method: 'POST',
    url: '/api/v1/admin/products-sync/compare',
    data,
  });

/** 推送勾选的产品数据到对端数据库（含冲突资源关联选择） */
export const postProductSyncPush = (
  data: PostProductSyncPushReq,
): Promise<PostProductSyncPushRes> =>
  request({
    method: 'POST',
    url: '/api/v1/admin/products-sync/push',
    data,
  });
