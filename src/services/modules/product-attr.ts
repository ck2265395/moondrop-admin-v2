import request from '../request';

/** 扩展属性值类型 */
export enum ProductAttrType {
  BOOLEAN = 'boolean',
  NUMBER = 'number',
  STRING = 'string',
  TEXT = 'text',
  ENUM = 'enum',
  MULTI_ENUM = 'multiEnum',
}

export interface ProductAttrOption {
  value: string;
  label: string;
}

/** 扩展属性值（与值类型对应） */
export type ProductAttrValue = string | number | boolean | string[] | null;

export interface GetProductAttrRes {
  uuid: string;
  key: string;
  name: string;
  type: ProductAttrType;
  defaultValue?: unknown;
  options?: ProductAttrOption[];
  sort: number;
  /** 展示位置锚点：产品字段名，空表示排在固定属性之后 */
  anchorKey: string;
  isPublic: boolean;
  status: number;
  remark: string;
  createTime: number;
  updateTime: number;
}

export const getProductAttrAll = (): Promise<GetProductAttrRes[]> => {
  return request({
    url: '/api/v1/admin/product-attrs',
  });
};

export interface PostProductAttrReq {
  key: string;
  name: string;
  type: ProductAttrType;
  defaultValue?: unknown;
  options?: ProductAttrOption[];
  isPublic?: boolean;
  remark?: string;
  /** 插入位置：排在该属性键之后，空字符串表示最前面，不传表示最后 */
  afterKey?: string;
}

export const postProductAttr = (opt: PostProductAttrReq): Promise<{ uuid: string }> => {
  return request({
    url: '/api/v1/admin/product-attrs',
    method: 'POST',
    data: opt,
  });
};

export interface PatchProductAttrReq {
  name?: string;
  defaultValue?: unknown;
  options?: ProductAttrOption[];
  isPublic?: boolean;
  remark?: string;
  status?: number;
  afterKey?: string;
}

export const patchProductAttr = (uuid: string, opt: PatchProductAttrReq): Promise<void> => {
  return request({
    url: `/api/v1/admin/product-attrs/${uuid}`,
    method: 'PATCH',
    data: opt,
  });
};
