import type { PageFilter } from '@/interfaces/PageFilter';
import type { PageResult } from '@/interfaces/PageResult';
import request from '../request';

export interface GetShortLinkReq extends PageFilter {
  keyword?: string;
  bizType?: string;
  /** 关联业务对象类型，如 product=产品 */
  bizRefType?: string;
  /** 关联业务对象 uuid，如产品 uuid */
  bizRefUuid?: string;
  status?: number;
}

export interface ShortLinkItem {
  uuid: string;
  code: string;
  shortUrl: string;
  targetUrl: string;
  title: string;
  bizType: string;
  bizKey: string;
  /** 关联业务对象类型，通用短链为空 */
  bizRefType: string;
  /** 关联业务对象 uuid，通用短链为空 */
  bizRefUuid: string;
  /** 关联业务对象展示名（如产品型号），无关联时为空 */
  refName: string;
  status: number;
  /** 过期时间（毫秒时间戳，0 表示永久） */
  expireTime: number;
  clickCount: number;
  remark: string;
  createTime: number | string;
  updateTime: number | string;
}

export interface PostShortLinkReq {
  targetUrl: string;
  title?: string;
  bizType?: string;
  status?: number;
  /** 过期时间（毫秒时间戳，0 表示永久） */
  expireTime?: number;
  remark?: string;
}

export interface ShortLinkCreateRes {
  uuid: string;
  code: string;
  shortUrl: string;
}

export interface PostManualShortLinkReq {
  productUuid: string;
  lang: string;
  targetUrl: string;
  title?: string;
}

export const getShortLinkAll = (params?: GetShortLinkReq): Promise<PageResult<ShortLinkItem>> => {
  return request({
    url: '/api/v2/admin/short-link/all',
    params,
  });
};

export const postShortLink = (opt: PostShortLinkReq): Promise<ShortLinkCreateRes> => {
  return request({
    url: '/api/v2/admin/short-link',
    method: 'POST',
    data: opt,
  });
};

/** 说明书二维码专用：按产品+语言复用同一短码 */
export const postManualShortLink = (opt: PostManualShortLinkReq): Promise<ShortLinkCreateRes> => {
  return request({
    url: '/api/v2/admin/short-link/manual',
    method: 'POST',
    data: opt,
  });
};

export const patchShortLink = (opt: Partial<PostShortLinkReq>, uuid: string): Promise<void> => {
  return request({
    url: `/api/v2/admin/short-link/${uuid}`,
    method: 'PATCH',
    data: opt,
  });
};

export const deleteShortLink = (uuid: string): Promise<void> => {
  return request({
    url: `/api/v2/admin/short-link/${uuid}`,
    method: 'DELETE',
  });
};
