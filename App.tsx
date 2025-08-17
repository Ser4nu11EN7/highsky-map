
import React, { useState, useMemo, useCallback, useEffect } from 'react';
import L from 'leaflet';
import { Sidebar } from './components/Sidebar';
import { PointInfoPanel } from './components/PointInfoPanel';
import { MapWrapper } from './components/MapWrapper';
import { sitePoints as allPointsData } from './services/data';
import { FilterState, SitePoint, FovSector, DrawingState, FovParamState } from './types';
import { INITIAL_FILTERS, TOWER_HEIGHT_MAX } from './constants';
import { BuildingSiteIcon, EyeIcon, EyeOffIcon } from './components/icons';

// --- Leaflet Prototype Extension ---
// Extend Leaflet's LatLng to include bearing and destination methods
// to avoid a dependency on a geometry plugin.

if (!L.LatLng.prototype.bearingTo) {
    L.LatLng.prototype.bearingTo = function (other: L.LatLngExpression): number {
        const otherLatLng = L.latLng(other);
        const toRad = Math.PI / 180;
        const lat1 = this.lat * toRad;
        const lon1 = this.lng * toRad;
        const lat2 = otherLatLng.lat * toRad;
        const lon2 = otherLatLng.lng * toRad;
        const deltaLon = lon2 - lon1;

        const y = Math.sin(deltaLon) * Math.cos(lat2);
        const x = Math.cos(lat1) * Math.sin(lat2) -
                  Math.sin(lat1) * Math.cos(lat2) * Math.cos(deltaLon);
        const bearing = Math.atan2(y, x);

        return (bearing * 180 / Math.PI + 360) % 360;
    };
}

if (!L.LatLng.prototype.destinationPoint) {
    L.LatLng.prototype.destinationPoint = function (distance: number, bearing: number): L.LatLng {
        const R = 6371e3; // Earth's radius in metres
        const toRad = Math.PI / 180;
        const toDeg = 180 / Math.PI;

        const brng = bearing * toRad;
        const lat1 = this.lat * toRad;
        const lon1 = this.lng * toRad;

        const lat2 = Math.asin(Math.sin(lat1) * Math.cos(distance / R) +
                        Math.cos(lat1) * Math.sin(distance / R) * Math.cos(brng));
        
        const lon2 = lon1 + Math.atan2(Math.sin(brng) * Math.sin(distance / R) * Math.cos(lat1),
                                     Math.cos(distance / R) - Math.sin(lat1) * Math.sin(lat2));

        return new L.LatLng(lat2 * toDeg, lon2 * toDeg);
    };
}

// Tell TypeScript about the new methods
declare module 'leaflet' {
  interface LatLng {
    bearingTo(other: LatLngExpression): number;
    destinationPoint(distance: number, bearing: number): LatLng;
  }
}
// --- End of Extension ---

// --- Helper Functions ---
const calculateSectorPoints = (center: L.LatLng, radius: number, azimuth: number, angle: number, segments = 50): [number, number][] => {
    const points: [number, number][] = [[center.lat, center.lng]];
    const startAngle = azimuth - angle / 2;
    for (let i = 0; i <= segments; i++) {
        const currentAngle = startAngle + (angle / segments) * i;
        const dest = center.destinationPoint(radius, currentAngle);
        points.push([dest.lat, dest.lng]);
    }
    return points;
};


// --- Initial States ---
const initialDrawingState: DrawingState = {
    isActive: false,
    step: 1,
    point: null,
    directionEnd: null,
    azimuth: 0,
    angle: 0,
    radius: 0,
};

// --- Main App Component ---
const App: React.FC = () => {
    const [isSidebarCollapsed, setSidebarCollapsed] = useState(false);
    const [filters, setFilters] = useState<FilterState>(INITIAL_FILTERS);
    const [selectedPoint, setSelectedPoint] = useState<SitePoint | null>(null);
    const [drawnSectors, setDrawnSectors] = useState<FovSector[]>([]);
    
    // Map Layer Toggles
    const [showExisting, setShowExisting] = useState(true);
    const [showPlannable, setShowPlannable] = useState(true);
    const [showFov, setShowFov] = useState(true);
    
    // Drawing & Editing State
    const [drawingState, setDrawingState] = useState<DrawingState>(initialDrawingState);
    const [editingPointId, setEditingPointId] = useState<string | null>(null);
    const [candidateSector, setCandidateSector] = useState<FovSector | null>(null);
    const [highlightedSectorId, setHighlightedSectorId] = useState<string | 'candidate' | null>(null);
    const [panelWidth, setPanelWidth] = useState(450);

    const mapRef = React.createRef<any>();

    const filteredPoints = useMemo(() => {
        return allPointsData.filter(point => {
            const F = filters;
            if (F.searchTerm && !point.name.toLowerCase().includes(F.searchTerm.toLowerCase())) return false;
            if (F.administrativeArea.length && !F.administrativeArea.includes(point.administrativeArea)) return false;
            if (F.propertyRights.length && !F.propertyRights.includes(point.propertyRights)) return false;
            if (F.businessType.length && !F.businessType.includes(point.businessType)) return false;
            if (F.towerType.length && !F.towerType.includes(point.towerType)) return false;
            if (F.equipmentRoom.length && !F.equipmentRoom.includes(point.equipmentRoom)) return false;
            if (F.region.length && !F.region.includes(point.region)) return false;
            if (F.constructionUnit.length && !F.constructionUnit.includes(point.constructionUnit)) return false;
            
            const height = point.towerHeight ?? -1; // Treat null height as -1 to fail range checks unless specifically handled
            if (height < F.towerHeight[0] || (height > F.towerHeight[1] && F.towerHeight[1] < TOWER_HEIGHT_MAX)) return false;
            // Case for null height: only include if max range is at TOWER_HEIGHT_MAX
            if (point.towerHeight === null && F.towerHeight[1] < TOWER_HEIGHT_MAX) return false;

            return true;
        });
    }, [filters]);

    const resetAllDrawingStates = () => {
        setDrawingState(initialDrawingState);
        setEditingPointId(null);
        setCandidateSector(null);
        setHighlightedSectorId(null);
    };

    const handlePointSelect = (point: SitePoint | null) => {
        setSelectedPoint(point);
    };
    
    const handleCreateFov = (newSector: FovSector) => {
        const existingIndex = drawnSectors.findIndex(s => s.pointId === newSector.pointId);
        if (existingIndex !== -1) {
            setDrawnSectors(prev => {
                const newSectors = [...prev];
                newSectors[existingIndex] = newSector;
                return newSectors;
            });
        } else {
            setDrawnSectors(prev => [...prev, newSector]);
        }
        resetAllDrawingStates();
    }

    const handleDeleteFov = (pointId: string) => {
        setDrawnSectors(prev => prev.filter(s => s.pointId !== pointId));
        if (editingPointId === pointId) {
            resetAllDrawingStates();
        }
    };

    const handleMapClick = useCallback((e: L.LeafletMouseEvent) => {
        if (!drawingState.isActive) return;

        const centerLatLng = L.latLng(drawingState.point!.coordinates);

        switch (drawingState.step) {
            case 1:
                setDrawingState(prev => ({ ...prev, step: 2, directionEnd: [e.latlng.lat, e.latlng.lng] }));
                break;
            case 2:
                const directionEnd = L.latLng(drawingState.directionEnd!);
                const azimuth = centerLatLng.bearingTo(directionEnd);
                const mouseAngle = (centerLatLng.bearingTo(e.latlng) - azimuth + 360) % 360;
                const symmetricalAngle = Math.abs(mouseAngle > 180 ? mouseAngle - 360 : mouseAngle) * 2;
                setDrawingState(prev => ({ ...prev, step: 3, azimuth, angle: symmetricalAngle }));
                break;
            case 3:
                const radius = centerLatLng.distanceTo(e.latlng);
                const finalPoints = calculateSectorPoints(centerLatLng, radius, drawingState.azimuth, drawingState.angle);
                
                const newSector: FovSector = {
                    id: `fov-${drawingState.point!.id}-${Date.now()}`,
                    pointId: drawingState.point!.id,
                    pointType: drawingState.point!.type,
                    center: drawingState.point!.coordinates,
                    radius,
                    startAngle: drawingState.azimuth - drawingState.angle / 2,
                    endAngle: drawingState.azimuth + drawingState.angle / 2,
                    points: finalPoints,
                };

                if (editingPointId) {
                    setCandidateSector(newSector);
                    setDrawingState(initialDrawingState); // Stop drawing, wait for user choice
                } else {
                    handleCreateFov(newSector);
                }
                break;
        }
    }, [drawingState, editingPointId]);

    const handlePointRightClick = (point: SitePoint) => {
        resetAllDrawingStates();
        const existingSector = drawnSectors.find(s => s.pointId === point.id);
        if (existingSector) {
            setEditingPointId(point.id);
        }
        setSelectedPoint(point);
        setDrawingState({ ...initialDrawingState, isActive: true, point: point });
    };

    const handleSectorDoubleClick = (id: string | 'candidate') => {
        if (id === 'candidate' && candidateSector) {
             handleCreateFov(candidateSector);
        } else {
            // If user double-clicks original, it means "cancel edit"
            resetAllDrawingStates();
        }
    };
    
    const handleCreateFovFromParams = (pointId: string, params: FovParamState) => {
        const point = allPointsData.find(p => p.id === pointId);
        if (!point) return;

        const directions: { [key: string]: number } = { N: 0, NE: 45, E: 90, SE: 135, S: 180, SW: 225, W: 270, NW: 315 };
        const azimuth = params.direction === 'custom' ? params.customAngle : directions[params.direction];

        const centerLatLng = L.latLng(point.coordinates);
        const finalPoints = calculateSectorPoints(centerLatLng, params.radius, azimuth, params.sectorAngle);

        const newSector: FovSector = {
            id: `fov-${point.id}-${Date.now()}`,
            pointId: point.id,
            pointType: point.type,
            center: point.coordinates,
            radius: params.radius,
            startAngle: azimuth - params.sectorAngle / 2,
            endAngle: azimuth + params.sectorAngle / 2,
            points: finalPoints,
        };
        handleCreateFov(newSector);
    }
    
    // Effect to handle map view changes when a point is selected
    useEffect(() => {
        if (!mapRef.current || !selectedPoint) return;
        const map = mapRef.current;

        const targetLatLng = L.latLng(selectedPoint.coordinates);
        // Ensure we zoom in, but respect user's deeper zoom level
        const targetZoom = Math.max(map.getZoom(), 15);

        // Calculate the horizontal offset to center the point in the visible area.
        // We want the point to be left of the screen's center by half the panel's width.
        // To achieve this, we set the map's new center to be to the RIGHT of the point by that same offset.
        const offset = panelWidth / 2;
        
        // Project the target lat/lng to a world pixel coordinate at the target zoom level
        const targetPoint = map.project(targetLatLng, targetZoom);
        // Add the offset to find the new desired center point in pixels
        const newCenterPoint = targetPoint.add(L.point(offset, 0));
        // Unproject the new center point back to a lat/lng
        const newCenterLatLng = map.unproject(newCenterPoint, targetZoom);
        
        map.flyTo(newCenterLatLng, targetZoom, {
            animate: true,
            duration: 0.7,
        });
        
    }, [selectedPoint, panelWidth, mapRef]);

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                resetAllDrawingStates();
            }
        };
        const mapElement = document.querySelector('.leaflet-container');
        if (mapElement) {
            if (drawingState.isActive) mapElement.classList.add('crosshair-cursor');
            else mapElement.classList.remove('crosshair-cursor');
        }
        window.addEventListener('keydown', handleKeyDown);
        return () => {
            if (mapElement) mapElement.classList.remove('crosshair-cursor');
            window.removeEventListener('keydown', handleKeyDown);
        };
    }, [drawingState.isActive]);
    
    let bottomBarMessage = '';
    if (drawingState.isActive) {
        bottomBarMessage = `绘制模式: ${drawingState.step === 1 ? '1. 单击确定方向' : drawingState.step === 2 ? '2. 单击确定扇形角度' : '3. 单击确定半径'} (按 Esc 退出)`;
    } else if (candidateSector) {
        bottomBarMessage = '编辑模式: 双击高亮区域以确认选择，或重新右键单击点位以取消。';
    }

    const selectedPointHasFov = useMemo(() => {
        if (!selectedPoint) return false;
        return drawnSectors.some(s => s.pointId === selectedPoint.id);
    }, [selectedPoint, drawnSectors]);


    return (
        <div className="h-screen w-screen bg-slate-100 flex overflow-hidden">
            <style>{`.leaflet-right { right: ${isSidebarCollapsed ? '16px' : '466px'}; transition: right 0.3s ease-in-out; }`}</style>
            <div className={`h-full flex-shrink-0 transition-all duration-300 ${isSidebarCollapsed ? 'w-16' : 'w-full md:w-96'}`}>
                <Sidebar
                    isCollapsed={isSidebarCollapsed}
                    toggleCollapse={() => setSidebarCollapsed(!isSidebarCollapsed)}
                    filters={filters}
                    setFilters={setFilters}
                    points={filteredPoints}
                    onPointSelect={handlePointSelect}
                    selectedPointId={selectedPoint?.id || null}
                />
            </div>
            
            <main className="flex-grow h-full relative">
                <MapWrapper
                    ref={mapRef}
                    points={filteredPoints}
                    selectedPoint={selectedPoint}
                    onPointSelect={handlePointSelect}
                    onPointRightClick={handlePointRightClick}
                    showExisting={showExisting}
                    showPlannable={showPlannable}
                    showFov={showFov}
                    drawnSectors={drawnSectors}
                    drawingState={drawingState}
                    handleMapClick={handleMapClick}
                    editingPointId={editingPointId}
                    candidateSector={candidateSector}
                    highlightedSectorId={highlightedSectorId}
                    onSectorHover={setHighlightedSectorId}
                    onSectorDoubleClick={handleSectorDoubleClick}
                />
                
                <div className="absolute top-4 left-4 z-[1000] flex flex-col space-y-2">
                    <button onClick={() => setShowExisting(!showExisting)} title="显示/隐藏 已建点位" className={`p-2 rounded-lg shadow-lg flex items-center justify-center ${showExisting ? 'bg-blue-500 text-white' : 'bg-white/80 backdrop-blur-sm text-slate-700'}`}>
                        <BuildingSiteIcon className="w-6 h-6" />
                    </button>
                    <button onClick={() => setShowPlannable(!showPlannable)} title="显示/隐藏 可建点位" className={`p-2 rounded-lg shadow-lg flex items-center justify-center ${showPlannable ? 'bg-slate-600 text-white' : 'bg-white/80 backdrop-blur-sm text-slate-700'}`}>
                        <BuildingSiteIcon className="w-6 h-6" />
                    </button>
                     <button onClick={() => setShowFov(!showFov)} title="显示/隐藏 可视域" className={`p-2 rounded-lg shadow-lg flex items-center justify-center ${showFov ? 'bg-green-500 text-white' : 'bg-white/80 backdrop-blur-sm text-slate-700'}`}>
                        {showFov ? <EyeIcon className="w-6 h-6"/> : <EyeOffIcon className="w-6 h-6"/>}
                    </button>
                </div>
                
                 {bottomBarMessage && (
                    <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-[1000] bg-yellow-400 text-black px-4 py-2 rounded-lg shadow-lg text-sm font-semibold animate-pulse">
                        {bottomBarMessage}
                    </div>
                )}
                
                <PointInfoPanel 
                    point={selectedPoint} 
                    onClose={() => setSelectedPoint(null)}
                    onCreateFov={handleCreateFovFromParams}
                    hasFov={selectedPointHasFov}
                    onDeleteFov={handleDeleteFov}
                    panelWidth={panelWidth}
                    onWidthChange={setPanelWidth}
                />
            </main>
        </div>
    );
};

export default App;
