import type { PageFilter } from '@/interfaces/PageFilter';
import type { PageResult } from '@/interfaces/PageResult';
import request from '../request';

export interface WhiteNoiseAudioTagName {
  'zh-CN': string;
  'zh-TW'?: string;
  'en-US'?: string;
  'ja-JP'?: string;
  'ko-KR'?: string;
  /** 其他语种（与后端 SUPPORTED_LANGUAGES 对齐，如 de-DE / ro-RO） */
  [lang: string]: string | undefined;
}

export interface GetWhiteNoiseAudioTagReq extends PageFilter {
  keyword?: string;
  status?: number;
}

export interface GetWhiteNoiseAudioTagRes {
  uuid: string;
  name: WhiteNoiseAudioTagName;
  status: number;
  sort: number;
  createTime: number;
}

export interface PostWhiteNoiseAudioTagReq {
  name: WhiteNoiseAudioTagName;
  sort?: number;
  status?: number;
}

export interface WhiteNoiseAudioTagBackfillItem {
  name: string;
  rowCount: number;
}

export interface WhiteNoiseAudioTagBackfillMatchedItem extends WhiteNoiseAudioTagBackfillItem {
  tagUuid: string;
}

export interface GetWhiteNoiseAudioTagBackfillPreviewRes {
  totalRows: number;
  filledRows: number;
  pendingRows: number;
  distinctNames: number;
  matched: WhiteNoiseAudioTagBackfillMatchedItem[];
  missing: WhiteNoiseAudioTagBackfillItem[];
  duplicates: WhiteNoiseAudioTagBackfillItem[];
  skipped: WhiteNoiseAudioTagBackfillItem[];
}

export interface PostWhiteNoiseAudioTagBackfillRes {
  updatedRows: number;
  skippedRows: number;
}

export const getWhiteNoiseAudioTagIndex = (
  params?: GetWhiteNoiseAudioTagReq,
): Promise<PageResult<GetWhiteNoiseAudioTagRes>> => {
  return request({
    url: '/api/v1/admin/white-noise-audio-tag-dicts/index',
    params,
  });
};

export const getWhiteNoiseAudioTagAll = (): Promise<GetWhiteNoiseAudioTagRes[]> => {
  return request({
    url: '/api/v1/admin/white-noise-audio-tag-dicts/all',
  });
};

export const postWhiteNoiseAudioTag = (opt: PostWhiteNoiseAudioTagReq): Promise<string> => {
  return request({
    url: '/api/v1/admin/white-noise-audio-tag-dicts',
    method: 'POST',
    data: opt,
  });
};

export const patchWhiteNoiseAudioTag = (
  opt: Partial<PostWhiteNoiseAudioTagReq>,
  uuid: string,
): Promise<void> => {
  return request({
    url: `/api/v1/admin/white-noise-audio-tag-dicts/${uuid}`,
    method: 'PATCH',
    data: opt,
  });
};

export const deleteWhiteNoiseAudioTag = (uuid: string): Promise<void> => {
  return request({
    url: `/api/v1/admin/white-noise-audio-tag-dicts/${uuid}`,
    method: 'DELETE',
  });
};

export const getWhiteNoiseAudioTagBackfillPreview =
  (): Promise<GetWhiteNoiseAudioTagBackfillPreviewRes> => {
    return request({
      url: '/api/v1/admin/white-noise-audio-tag-dicts/backfill/preview',
    });
  };

export const postWhiteNoiseAudioTagBackfill = (): Promise<PostWhiteNoiseAudioTagBackfillRes> => {
  return request({
    url: '/api/v1/admin/white-noise-audio-tag-dicts/backfill',
    method: 'POST',
  });
};
