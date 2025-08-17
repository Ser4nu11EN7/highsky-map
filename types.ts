export type PointType = 'existing' | 'plannable';

export interface SitePoint {
  id: string;
  name: string;
  type: PointType;
  coordinates: [number, number];
  administrativeArea: string;
  propertyRights: string;
  businessType: string;
  towerType: string;
  towerHeight: number | null;
  equipmentRoom: string;
  region: string;
  constructionUnit: string;
  isRealData?: boolean;
}

export interface FilterState {
  searchTerm: string;
  administrativeArea: string[];
  propertyRights: string[];
  businessType: string[];
  towerType: string[];
  towerHeight: [number, number];
  equipmentRoom: string[];
  region: string[];
  constructionUnit: string[];
}

export interface FovSector {
  id: string;
  pointId: string;
  pointType: PointType;
  center: [number, number];
  radius: number;
  startAngle: number;
  endAngle: number;
  points: [number, number][];
}

export interface DrawingState {
  isActive: boolean;
  step: 1 | 2 | 3;
  point: SitePoint | null;
  directionEnd: [number, number] | null;
  azimuth: number; // Bearing/direction in degrees
  angle: number; // FOV angle
  radius: number; // in meters
}

export interface FovParamState {
    direction: string;
    customAngle: number;
    sectorAngle: number;
    radius: number;
}
