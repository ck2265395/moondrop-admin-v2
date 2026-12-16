import request from '../request';
import type { AppPlatform, AppRegion } from './app-upgrade';

export enum HotPatchType {
  RENDERER = 'renderer',
}

/** 补丁生效方式 */
export enum HotPatchApplyMode {
  /** 下次启动生效 */
  NEXT_LAUNCH = 'nextLaunch',
  /** 下载完成后提示用户立即刷新 */
  PROMPT = 'prompt',
}

export interface GetAppHotPatchAllReq {
  patchType?: HotPatchType;
  platform?: AppPlatform;
  status?: 0 | 1;
}

export interface GetAppHotPatchAllRes {
  uuid: string;
  patchType: HotPatchType;
  platform: AppPlatform;
  region: AppRegion;
  minVersion: string;
  maxVersion: string;
  priority: number;
  conditions: Record<string, unknown>;
  patchVersion: number;
  downloadUrl: string;
  fileSize: number;
  fileMd5: string;
  applyMode: HotPatchApplyMode;
  releaseNotes: string;
  releaseNotesEnUS: string;
  releaseNotesJaJP: string;
  releaseNotesKoKR: string;
  status: 0 | 1;
  downloadCountByCheck: number;
  createTime: number;
  updateTime: number;
}

export interface PostAppHotPatchReq {
  patchType?: HotPatchType;
  platform?: AppPlatform;
  region?: AppRegion;
  minVersion: string;
  maxVersion?: string;
  priority?: number;
  conditions?: Record<string, unknown>;
  patchVersion: number;
  downloadUrl: string;
  fileSize?: number;
  fileMd5?: string;
  applyMode?: HotPatchApplyMode;
  releaseNotes?: string;
  releaseNotesEnUS?: string;
  releaseNotesJaJP?: string;
  releaseNotesKoKR?: string;
  status?: 0 | 1;
}

export const getAppHotPatchAll = (
  params?: GetAppHotPatchAllReq,
): Promise<GetAppHotPatchAllRes[]> => {
  return request({
    url: '/api/v1/admin/app-hot-patch/all',
    params,
  });
};

export const postAppHotPatch = (opt: PostAppHotPatchReq): Promise<{ uuid: string }> => {
  return request({
    url: '/api/v1/admin/app-hot-patch',
    method: 'POST',
    data: opt,
  });
};

export type PatchAppHotPatchReq = Partial<PostAppHotPatchReq>;
export const patchAppHotPatch = (opt: PatchAppHotPatchReq, uuid: string): Promise<void> => {
  return request({
    url: `/api/v1/admin/app-hot-patch/${uuid}`,
    method: 'PATCH',
    data: opt,
  });
};

export const deleteAppHotPatch = (uuid: string): Promise<void> => {
  return request({
    url: `/api/v1/admin/app-hot-patch/${uuid}`,
    method: 'DELETE',
  });
};
