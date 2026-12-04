import type { PageFilter } from '@/interfaces/PageFilter';
import type { PageResult } from '@/interfaces/PageResult';
import request from '../request';

export interface PchubFunctionModuleName {
  'zh-CN': string;
  'zh-TW'?: string;
  'en-US'?: string;
  'ja-JP'?: string;
  'ko-KR'?: string;
  /** 其他语种（与后端 SUPPORTED_LANGUAGES 对齐，如 de-DE / ro-RO） */
  [lang: string]: string | undefined;
}

export interface GetPchubFunctionModuleReq extends PageFilter {
  keyword?: string;
  status?: number;
}

export interface GetPchubFunctionModuleRes {
  uuid: string;
  name: PchubFunctionModuleName;
  status: number;
  sort: number;
  createTime: number;
  updateTime: number;
}

export interface PostPchubFunctionModuleReq {
  name: PchubFunctionModuleName;
  sort?: number;
  status?: number;
}

export const getPchubFunctionModuleIndex = (
  params?: GetPchubFunctionModuleReq,
): Promise<PageResult<GetPchubFunctionModuleRes>> => {
  return request({
    url: '/api/v2/admin/pchub-function-module/index',
    params,
  });
};

export const postPchubFunctionModule = (opt: PostPchubFunctionModuleReq): Promise<string> => {
  return request({
    url: '/api/v2/admin/pchub-function-module',
    method: 'POST',
    data: opt,
  });
};

export const patchPchubFunctionModule = (
  opt: Partial<PostPchubFunctionModuleReq>,
  uuid: string,
): Promise<void> => {
  return request({
    url: `/api/v2/admin/pchub-function-module/${uuid}`,
    method: 'PATCH',
    data: opt,
  });
};

export const patchPchubFunctionModuleSort = (uuids: string[]): Promise<void> => {
  return request({
    url: '/api/v2/admin/pchub-function-module/sort',
    method: 'PATCH',
    data: { uuids },
  });
};

export const deletePchubFunctionModule = (uuid: string): Promise<void> => {
  return request({
    url: `/api/v2/admin/pchub-function-module/${uuid}`,
    method: 'DELETE',
  });
};
