import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { FilterState, SitePoint } from '../types';
import { 
    ChevronLeftIcon, 
    SearchIcon, 
    ChevronRightIcon, 
    StarIcon,
    ChevronDownIcon,
    CloseIcon
} from './icons';
import {
    ADMINISTRATIVE_AREAS,
    PROPERTY_RIGHTS,
    BUSINESS_TYPES,
    TOWER_TYPES,
    EQUIPMENT_ROOMS,
    REGIONS,
    CONSTRUCTION_UNITS,
    TOWER_HEIGHT_MAX,
    INITIAL_FILTERS
} from '../constants';

// --- Reusable Filter Components ---

const useClickOutside = (ref: React.RefObject<HTMLElement>, handler: () => void) => {
    useEffect(() => {
        const listener = (event: MouseEvent | TouchEvent) => {
            if (!ref.current || ref.current.contains(event.target as Node)) {
                return;
            }
            handler();
        };
        document.addEventListener('mousedown', listener);
        document.addEventListener('touchstart', listener);
        return () => {
            document.removeEventListener('mousedown', listener);
            document.removeEventListener('touchstart', listener);
        };
    }, [ref, handler]);
};

const FilterDropdown: React.FC<{
    title: string;
    options: string[];
    selected: string[];
    onChange: (selected: string[]) => void;
}> = ({ title, options, selected, onChange }) => {
    const [isOpen, setIsOpen] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const dropdownRef = useRef<HTMLDivElement>(null);
    useClickOutside(dropdownRef, () => setIsOpen(false));

    const filteredOptions = options.filter(opt => opt.toLowerCase().includes(searchTerm.toLowerCase()));

    return (
        <div className="relative" ref={dropdownRef}>
            <button 
                onClick={() => setIsOpen(!isOpen)} 
                className="w-full flex items-center justify-between px-3 py-2 bg-white border border-slate-300 rounded-md text-sm text-slate-700 hover:bg-slate-50"
                aria-haspopup="true"
                aria-expanded={isOpen}
            >
                <span>{title} {selected.length > 0 && `(${selected.length})`}</span>
                <ChevronDownIcon className={`w-5 h-5 text-slate-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
            </button>
            {isOpen && (
                <div className="absolute top-full mt-1 w-full max-w-xs bg-white border border-slate-200 rounded-md shadow-lg z-20">
                    <div className="p-2">
                         <input
                            type="text"
                            placeholder="搜索选项..."
                            value={searchTerm}
                            onChange={e => setSearchTerm(e.target.value)}
                            className="w-full px-2 py-1 border border-slate-300 rounded-md text-sm"
                        />
                    </div>
                    <div className="max-h-60 overflow-y-auto p-2 space-y-1">
                        {filteredOptions.map(option => (
                            <label key={option} className="flex items-center space-x-2 p-1 rounded-md hover:bg-slate-100 cursor-pointer">
                                <input
                                    type="checkbox"
                                    className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                                    checked={selected.includes(option)}
                                    onChange={e => {
                                        const newSelection = e.target.checked
                                            ? [...selected, option]
                                            : selected.filter(item => item !== option);
                                        onChange(newSelection);
                                    }}
                                />
                                <span className="text-sm text-slate-600">{option}</span>
                            </label>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
};

const ActiveFilters: React.FC<{
    filters: FilterState;
    setFilters: React.Dispatch<React.SetStateAction<FilterState>>;
}> = ({ filters, setFilters }) => {
    const handleRemove = (key: keyof FilterState, valueToRemove: string) => {
        setFilters(prev => ({
            ...prev,
            [key]: (prev[key] as string[]).filter(v => v !== valueToRemove)
        }));
    };

    const activeFilterEntries = Object.entries(filters).flatMap(([key, values]) => 
        (key !== 'towerHeight' && Array.isArray(values)) ? values.map(value => ({ key: key as keyof FilterState, value })) : []
    );

    if (activeFilterEntries.length === 0) return null;

    return (
        <div className="p-3">
            <div className="flex flex-wrap gap-2 items-center">
                {activeFilterEntries.map(({ key, value }) => (
                     <span key={`${key}-${value}`} className="flex items-center bg-blue-100 text-blue-800 text-xs font-semibold pl-2 pr-1 py-0.5 rounded-full">
                        {value}
                        <button onClick={() => handleRemove(key, value)} className="ml-1 p-0.5 rounded-full hover:bg-blue-200">
                           <CloseIcon className="w-3 h-3"/>
                        </button>
                    </span>
                ))}
                <button 
                    onClick={() => setFilters(prev => ({ ...INITIAL_FILTERS, searchTerm: prev.searchTerm, towerHeight: prev.towerHeight }))}
                    className="text-xs text-slate-500 hover:text-slate-800 hover:underline"
                >
                    清除所有
                </button>
            </div>
        </div>
    );
};

const RangeSlider: React.FC<{
  min: number;
  max: number;
  values: [number, number];
  onChange: (values: [number, number]) => void;
}> = ({ min, max, values, onChange }) => {
  const [minVal, setMinVal] = useState(values[0]);
  const [maxVal, setMaxVal] = useState(values[1]);
  const minValRef = useRef<HTMLInputElement>(null);
  const maxValRef = useRef<HTMLInputElement>(null);
  const range = useRef<HTMLDivElement>(null);

  const getPercent = useCallback((value: number) => Math.round(((value - min) / (max - min)) * 100), [min, max]);

  useEffect(() => {
    setMinVal(values[0]);
  }, [values[0]]);

  useEffect(() => {
    setMaxVal(values[1]);
  }, [values[1]]);

  useEffect(() => {
    const minPercent = getPercent(minVal);
    const maxPercent = getPercent(maxVal);

    if (range.current) {
      range.current.style.left = `${minPercent}%`;
      range.current.style.width = `${maxPercent - minPercent}%`;
    }
  }, [minVal, maxVal, getPercent]);

  return (
    <div className="relative flex items-center justify-center h-8">
      <input
        type="range"
        min={min}
        max={max}
        value={minVal}
        ref={minValRef}
        onChange={(event) => {
          const value = Math.min(Number(event.target.value), maxVal - 1);
          setMinVal(value);
          onChange([value, maxVal]);
        }}
        className="thumb thumb--left absolute w-full h-2 bg-transparent appearance-none pointer-events-none"
        style={{ zIndex: minVal > max - 10 ? 5 : 3 }}
      />
      <input
        type="range"
        min={min}
        max={max}
        value={maxVal}
        ref={maxValRef}
        onChange={(event) => {
          const value = Math.max(Number(event.target.value), minVal + 1);
          setMaxVal(value);
          onChange([minVal, value]);
        }}
        className="thumb thumb--right absolute w-full h-2 bg-transparent appearance-none pointer-events-none"
        style={{ zIndex: 4 }}
      />

      <div className="relative w-full">
        <div className="absolute w-full h-1.5 bg-slate-200 rounded-lg" />
        <div ref={range} className="absolute h-1.5 bg-blue-500 rounded-lg" />
        <div className="absolute text-slate-700 text-sm -top-6" style={{ left: `calc(${getPercent(minVal)}% - 8px)` }}>{minVal}</div>
        <div className="absolute text-slate-700 text-sm -top-6" style={{ left: `calc(${getPercent(maxVal)}% - 8px)` }}>{maxVal === TOWER_HEIGHT_MAX ? `${maxVal}+` : maxVal}</div>
      </div>
      <style>{`
        .thumb::-webkit-slider-thumb {
          -webkit-appearance: none;
          appearance: none;
          width: 16px;
          height: 16px;
          border-radius: 50%;
          background: #3b82f6;
          border: 2px solid white;
          box-shadow: 0 0 0 2px #e2e8f0;
          cursor: pointer;
          pointer-events: all;
          margin-top: -6px;
        }
        .thumb::-moz-range-thumb {
          width: 16px;
          height: 16px;
          border-radius: 50%;
          background: #3b82f6;
          border: 2px solid white;
          box-shadow: 0 0 0 2px #e2e8f0;
          cursor: pointer;
          pointer-events: all;
        }
      `}</style>
    </div>
  );
};


// --- Main Sidebar Component ---

interface SidebarProps {
  isCollapsed: boolean;
  toggleCollapse: () => void;
  filters: FilterState;
  setFilters: React.Dispatch<React.SetStateAction<FilterState>>;
  points: SitePoint[];
  onPointSelect: (point: SitePoint | null) => void;
  selectedPointId: string | null;
}

export const Sidebar: React.FC<SidebarProps> = ({ isCollapsed, toggleCollapse, filters, setFilters, points, onPointSelect, selectedPointId }) => {
  const handleFilterChange = <K extends keyof FilterState>(key: K, value: FilterState[K]) => {
    setFilters(prev => ({ ...prev, [key]: value }));
  };

  const groupedPoints = useMemo(() => {
    return points.reduce<Record<string, SitePoint[]>>((acc, point) => {
      const area = point.administrativeArea;
      if (!acc[area]) {
        acc[area] = [];
      }
      acc[area].push(point);
      return acc;
    }, {});
  }, [points]);

  if (isCollapsed) {
    return (
      <div className="h-full bg-white shadow-lg flex flex-col items-center p-2 space-y-4">
        <button onClick={toggleCollapse} className="p-2 rounded-md hover:bg-slate-200">
          <ChevronRightIcon className="w-6 h-6 text-slate-600" />
        </button>
      </div>
    );
  }

  return (
    <div className="w-full md:w-96 bg-white shadow-lg flex flex-col h-full transition-all duration-300">
      <div className="p-3 border-b border-slate-200 flex items-center justify-between">
        <h1 className="text-xl font-bold text-slate-800">监控点位规划</h1>
        <button onClick={toggleCollapse} className="p-2 rounded-md hover:bg-slate-100">
          <ChevronLeftIcon className="w-6 h-6 text-slate-600" />
        </button>
      </div>
      
      {/* Search and Filter Section */}
      <div className="flex-shrink-0 border-b border-slate-200">
        <div className="p-3">
            <div className="relative">
              <SearchIcon className="w-5 h-5 text-slate-400 absolute top-1/2 left-3 -translate-y-1/2" />
              <input
                type="text"
                placeholder="搜索站址名称..."
                className="w-full pl-10 pr-4 py-2 border border-slate-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                value={filters.searchTerm}
                onChange={e => handleFilterChange('searchTerm', e.target.value)}
              />
            </div>
        </div>
        
        <ActiveFilters filters={filters} setFilters={setFilters} />

        <div className="p-3 pt-0 grid grid-cols-2 gap-2">
            <FilterDropdown title="行政区域" options={ADMINISTRATIVE_AREAS} selected={filters.administrativeArea} onChange={v => handleFilterChange('administrativeArea', v)} />
            <FilterDropdown title="原物理产权" options={PROPERTY_RIGHTS} selected={filters.propertyRights} onChange={v => handleFilterChange('propertyRights', v)} />
            <FilterDropdown title="建设单位" options={CONSTRUCTION_UNITS} selected={filters.constructionUnit} onChange={v => handleFilterChange('constructionUnit', v)} />
            <FilterDropdown title="业务类型" options={BUSINESS_TYPES} selected={filters.businessType} onChange={v => handleFilterChange('businessType', v)} />
            <FilterDropdown title="塔型" options={TOWER_TYPES} selected={filters.towerType} onChange={v => handleFilterChange('towerType', v)} />
            <FilterDropdown title="机房" options={EQUIPMENT_ROOMS} selected={filters.equipmentRoom} onChange={v => handleFilterChange('equipmentRoom', v)} />
            <FilterDropdown title="区域" options={REGIONS} selected={filters.region} onChange={v => handleFilterChange('region', v)} />
        </div>
        <div className="px-3 pb-3 pt-4">
            <label className="block text-sm font-medium text-slate-700 mb-4">塔高 (m)</label>
             <RangeSlider
                min={0}
                max={TOWER_HEIGHT_MAX}
                values={filters.towerHeight}
                onChange={(newValues) => handleFilterChange('towerHeight', newValues)}
            />
        </div>
      </div>

      {/* Point List Section */}
      <div className="flex-grow overflow-y-auto">
        {Object.keys(groupedPoints).length === 0 && <p className="p-4 text-slate-500 text-center">无匹配的点位</p>}
        {Object.entries(groupedPoints).map(([area, areaPoints]) => (
          <div key={area}>
            <h3 className="bg-slate-50 text-slate-600 font-semibold text-sm p-2 sticky top-0">{area} ({areaPoints.length})</h3>
            <ul>
              {areaPoints.map(point => (
                <li key={point.id}>
                  <button onClick={() => onPointSelect(point)} className={`w-full text-left p-3 border-l-4 ${selectedPointId === point.id ? 'bg-blue-50 border-blue-500' : 'border-transparent hover:bg-slate-50'}`}>
                    <div className="flex items-center justify-between">
                         <p className="text-sm font-medium text-slate-800 truncate">{point.name}</p>
                         {point.isRealData && <StarIcon className="w-4 h-4 text-yellow-500 flex-shrink-0 ml-2" title="示意点位" />}
                    </div>
                    <div className="flex items-center space-x-2 mt-1">
                        <span className={`px-2 py-0.5 text-xs rounded-full ${point.type === 'existing' ? 'bg-blue-100 text-blue-800' : 'bg-slate-200 text-slate-800'}`}>
                           {point.type === 'existing' ? '已建' : '可建'}
                        </span>
                        <span className="text-xs text-slate-500">{point.businessType}</span>
                        <span className="text-xs text-slate-500">{point.towerType}</span>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
};
