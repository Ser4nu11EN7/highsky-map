import React, { useState, useRef, useCallback, useEffect } from 'react';
import { SitePoint, FovParamState } from '../types';
import { CloseIcon, MaximizeIcon, ChevronRightIcon, TrashIcon } from './icons';

interface PointInfoPanelProps {
  point: SitePoint | null;
  onClose: () => void;
  onCreateFov: (pointId: string, params: FovParamState) => void;
  hasFov: boolean;
  onDeleteFov: (pointId: string) => void;
  panelWidth: number;
  onWidthChange: (newWidth: number) => void;
}

const FovCreator: React.FC<{ 
    point: SitePoint, 
    onCreateFov: (pointId: string, params: FovParamState) => void,
    hasFov: boolean,
    onDeleteFov: (pointId: string) => void,
}> = ({ point, onCreateFov, hasFov, onDeleteFov }) => {
    const [isOpen, setIsOpen] = useState(false);
    const [params, setParams] = useState<FovParamState>({
        direction: 'N',
        customAngle: 0,
        sectorAngle: 90,
        radius: 500,
    });

    const handleParamChange = (field: keyof FovParamState, value: string | number) => {
        setParams(prev => ({...prev, [field]: value}));
    }

    const handleSubmit = () => {
        onCreateFov(point.id, params);
        setIsOpen(false);
    }

    const directions = { N: 0, NE: 45, E: 90, SE: 135, S: 180, SW: 225, W: 270, NW: 315 };
    const buttonText = hasFov ? '更新可视域' : '生成';

    return (
        <div className="border-t border-slate-200">
             <div className="w-full flex justify-between items-center p-4 text-left font-semibold text-slate-700">
                <span>{hasFov ? '管理可视域' : '创建可视域'}</span>
                <div className="flex items-center space-x-2">
                    {hasFov && (
                        <button
                            onClick={() => {
                                if (isOpen) setIsOpen(false);
                                onDeleteFov(point.id);
                            }}
                            className="p-1.5 rounded-full text-slate-500 hover:bg-red-100 hover:text-red-600"
                            title="删除可视域"
                        >
                            <TrashIcon className="w-5 h-5" />
                        </button>
                    )}
                    <button onClick={() => setIsOpen(!isOpen)} className="p-1 rounded-full hover:bg-slate-200">
                        <ChevronRightIcon className={`w-5 h-5 transition-transform ${isOpen ? 'rotate-90' : ''} text-slate-500`} />
                    </button>
                </div>
            </div>
            {isOpen && (
                <div className="p-4 pt-0 space-y-4 bg-slate-50/50">
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-medium text-slate-600 mb-1">方向</label>
                            <select 
                                value={params.direction}
                                onChange={e => handleParamChange('direction', e.target.value)}
                                className="w-full p-2 border border-slate-300 rounded-md text-sm"
                            >
                                {Object.keys(directions).map(dir => <option key={dir} value={dir}>{dir}</option>)}
                                <option value="custom">自定义角度</option>
                            </select>
                        </div>
                        {params.direction === 'custom' && (
                             <div>
                                <label className="block text-sm font-medium text-slate-600 mb-1">角度 (°)</label>
                                <input 
                                    type="number" 
                                    value={params.customAngle}
                                    onChange={e => handleParamChange('customAngle', parseInt(e.target.value))}
                                    className="w-full p-2 border border-slate-300 rounded-md text-sm"
                                    min="0" max="360"
                                />
                            </div>
                        )}
                    </div>
                     <div>
                        <label className="block text-sm font-medium text-slate-600 mb-1">扇形角度 (°)</label>
                        <input 
                            type="number" 
                            value={params.sectorAngle}
                            onChange={e => handleParamChange('sectorAngle', parseInt(e.target.value))}
                            className="w-full p-2 border border-slate-300 rounded-md text-sm"
                            min="1" max="360"
                        />
                    </div>
                     <div>
                        <label className="block text-sm font-medium text-slate-600 mb-1">半径 (m)</label>
                        <input 
                            type="number" 
                            value={params.radius}
                            onChange={e => handleParamChange('radius', parseInt(e.target.value))}
                            className="w-full p-2 border border-slate-300 rounded-md text-sm"
                            min="1"
                        />
                    </div>
                    <button onClick={handleSubmit} className="w-full bg-blue-600 text-white font-semibold py-2 rounded-md hover:bg-blue-700">
                        {buttonText}
                    </button>
                </div>
            )}
        </div>
    );
}


export const PointInfoPanel: React.FC<PointInfoPanelProps> = ({ point, onClose, onCreateFov, hasFov, onDeleteFov, panelWidth, onWidthChange }) => {
  const panelRef = useRef<HTMLDivElement>(null);
  const isResizing = useRef(false);

  const handleMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    isResizing.current = true;
  };

  const handleMouseUp = useCallback(() => {
    isResizing.current = false;
  }, []);

  const handleMouseMove = useCallback((e: MouseEvent) => {
    if (isResizing.current) {
      const newWidth = window.innerWidth - e.clientX;
      if (newWidth > 300 && newWidth < 800) {
        onWidthChange(newWidth);
      }
    }
  }, [onWidthChange]);

  useEffect(() => {
    if (point) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    }
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [point, handleMouseMove, handleMouseUp]);


  if (!point) return null;

  const InfoRow: React.FC<{ label: string, value: React.ReactNode }> = ({ label, value }) => (
    <div className="grid grid-cols-3 gap-2 py-2 border-b border-slate-100">
      <dt className="text-sm font-medium text-slate-500">{label}</dt>
      <dd className="text-sm text-slate-800 col-span-2">{value}</dd>
    </div>
  );
  
  return (
    <div
      ref={panelRef}
      style={{ width: `${panelWidth}px` }}
      className="absolute top-4 right-4 bottom-4 bg-white/95 backdrop-blur-sm rounded-lg shadow-2xl flex flex-col z-[1001] transition-all duration-200"
    >
      <div 
        onMouseDown={handleMouseDown}
        className="absolute top-0 left-0 h-full w-2 cursor-col-resize"
        title="拖动以调整宽度"
      >
        <div className="h-full w-[1px] bg-slate-300 hover:w-[2px] hover:bg-blue-500 transition-all"></div>
      </div>
      
      <div className="p-4 flex-shrink-0">
        <div className="flex justify-between items-start">
            <div>
                <h2 className="text-lg font-bold text-slate-900">{point.name}</h2>
                <span className={`mt-1 inline-block px-2 py-0.5 text-xs rounded-full ${point.type === 'existing' ? 'bg-blue-100 text-blue-800' : 'bg-slate-200 text-slate-800'}`}>
                    {point.type === 'existing' ? '已建设点位' : '可建设点位'}
                </span>
            </div>
          <button onClick={onClose} className="p-1 rounded-full hover:bg-slate-200">
            <CloseIcon className="w-6 h-6 text-slate-600" />
          </button>
        </div>
      </div>

      {point.type === 'existing' && (
        <div className="p-4 bg-slate-50/50 border-y border-slate-200 flex-shrink-0">
          <div className="grid grid-cols-2 gap-4">
            {/* Panoramic Preview */}
            <div className="aspect-video bg-slate-800 text-white flex items-center justify-center relative group rounded-md overflow-hidden">
              <img
                src={`https://picsum.photos/seed/${point.id}-pano/400/225`}
                alt="全景预览"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-black/30"></div>
              <p className="absolute text-base font-semibold">全景预览</p>
              <button className="absolute top-2 right-2 p-1.5 bg-black/40 rounded-md text-white opacity-0 group-hover:opacity-100 transition-opacity" title="放大预览">
                <MaximizeIcon className="w-4 h-4" />
              </button>
            </div>

            {/* Detail Preview */}
            <div className="aspect-video bg-slate-800 text-white flex items-center justify-center relative group rounded-md overflow-hidden">
              <img
                src={`https://picsum.photos/seed/${point.id}-detail/400/225`}
                alt="细节预览"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-black/30"></div>
              <p className="absolute text-base font-semibold">细节预览</p>
              <button className="absolute top-2 right-2 p-1.5 bg-black/40 rounded-md text-white opacity-0 group-hover:opacity-100 transition-opacity" title="放大预览">
                <MaximizeIcon className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="flex-grow p-4 overflow-y-auto">
        <dl>
          <InfoRow label="点位ID" value={point.id} />
          <InfoRow label="建设单位" value={point.constructionUnit} />
          <InfoRow label="经纬度" value={`${point.coordinates[0].toFixed(6)}, ${point.coordinates[1].toFixed(6)}`} />
          <InfoRow label="行政区域" value={point.administrativeArea} />
          <InfoRow label="原物理产权" value={point.propertyRights} />
          <InfoRow label="业务类型" value={point.businessType} />
          <InfoRow label="塔型" value={point.towerType} />
          <InfoRow label="塔高" value={point.towerHeight ? `${point.towerHeight} 米` : '-'} />
          <InfoRow label="机房类型" value={point.equipmentRoom} />
          <InfoRow label="区域" value={point.region} />
        </dl>
      </div>
      <FovCreator 
        point={point} 
        onCreateFov={onCreateFov} 
        hasFov={hasFov}
        onDeleteFov={onDeleteFov} 
      />
    </div>
  );
};