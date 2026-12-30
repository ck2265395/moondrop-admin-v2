import request from '../request';

export type EsaCacheTargetKey =
  | 'products'
  | 'ota-configs'
  | 'ota-config-app-resources'
  | 'protocols'
  | 'policies'
  | 'icons';

export interface EsaCacheRuleInfo {
  ruleName?: string;
  rule?: string;
  sequence?: number;
  edgeCacheMode?: string;
  edgeCacheTtl?: number | null;
  browserCacheMode?: string;
  browserCacheTtl?: number | null;
  userLanguage?: string;
  userDeviceType?: string;
  userGeo?: string;
  queryStringMode?: string;
  queryString?: string;
  bypassCache?: string;
  serveStale?: string;
  edgeStatusCodeCacheTtl?: string;
}

export interface EsaCacheTargetItem {
  key: EsaCacheTargetKey;
  name: string;
  api: string;
  directory: string;
  /** 边缘节点缓存 TTL（秒），未匹配到规则时为 null */
  ttlSeconds?: number | null;
  /** 浏览器缓存 TTL（秒），未匹配到规则时为 null */
  browserTtlSeconds?: number | null;
  /** 命中的 ESA 缓存规则名称 */
  ruleName?: string;
  /** 命中的 ESA 缓存规则完整信息 */
  rule?: EsaCacheRuleInfo;
}

export interface EsaCacheQuota {
  /** 当日目录刷新总配额 */
  quota?: number | null;
  /** 当日目录刷新已用次数 */
  usage?: number | null;
  /** 当日目录刷新剩余次数 */
  remaining?: number | null;
  /** 30 天周期目录刷新总配额（0 表示未配置） */
  quota30Day?: number | null;
  /** 30 天周期目录刷新已用次数 */
  usage30Day?: number | null;
  /** 30 天周期目录刷新剩余次数（未配置时为 null） */
  remaining30Day?: number | null;
}

export interface GetEsaCacheTargetsRes {
  enabled: boolean;
  /** 拉取 ESA 缓存规则失败时的错误信息 */
  rulesError?: string;
  /** 目录刷新配额与用量 */
  quota?: EsaCacheQuota;
  /** 拉取刷新配额失败时的错误信息 */
  quotaError?: string;
  targets: EsaCacheTargetItem[];
}

export interface PostEsaCachePurgeRes {
  taskId: string;
}

/** 可清理的接口目录列表 */
export const getEsaCacheTargets = (): Promise<GetEsaCacheTargetsRes> =>
  request({
    url: '/api/v1/admin/esa-cache/targets',
  });

/** 按目录刷新 ESA 缓存 */
export const postEsaCachePurge = (
  targets: EsaCacheTargetKey[],
): Promise<PostEsaCachePurgeRes> =>
  request({
    url: '/api/v1/admin/esa-cache/purge',
    method: 'POST',
    data: { targets },
  });
