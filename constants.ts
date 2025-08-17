
import { FilterState } from './types';

export const INITIAL_FILTERS: FilterState = {
  searchTerm: '',
  administrativeArea: [],
  propertyRights: [],
  businessType: [],
  towerType: [],
  towerHeight: [0, 55],
  equipmentRoom: [],
  region: [],
  constructionUnit: [],
};

export const ADMINISTRATIVE_AREAS = ["灞桥区", "未央区", "港务区", "新城区", "碑林区", "曲江新区", "雁塔区", "高新区", "经开区"];
export const PROPERTY_RIGHTS = ["铁塔新建站", "移动陕西西安自有", "电信陕西省西安市自有", "中国联通陕西西安自有", "中国联通陕西西安租赁"];
export const BUSINESS_TYPES = ["地面站", "楼面站", "微站"];
export const TOWER_TYPES = ["简易塔", "景观塔", "普通地面塔", "普通楼面塔", "楼面抱杆"];
export const EQUIPMENT_ROOMS = ["一体化机柜", "自建彩钢板机房", "自建砖混机房", "RRU拉远", "租赁机房", "无机房", "一体化机房", "其他机房", "自建框架机房"];
export const REGIONS = ["浐灞区域", "三环内区域"];
export const CONSTRUCTION_UNITS = ["雪亮自建", "分局自建", "三类资源"];


export const MAP_CENTER: [number, number] = [34.28, 108.95];
export const MAP_ZOOM = 12;

export const TOWER_HEIGHT_MAX = 55;
