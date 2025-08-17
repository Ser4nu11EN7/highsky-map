import React, { useMemo, useState, useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap, Polygon, Polyline, CircleMarker, useMapEvents } from 'react-leaflet';
import MarkerClusterGroup from 'react-leaflet-cluster';
import L from 'leaflet';
import { SitePoint, FovSector, PointType, DrawingState } from '../types';
import { MAP_CENTER, MAP_ZOOM } from '../constants';
import { LocationMarkerIcon } from './icons';
import ReactDOMServer from 'react-dom/server';

// Helper to create custom HTML icons for Leaflet
const createDivIcon = (type: PointType) => {
    const iconHTML = ReactDOMServer.renderToString(
        <LocationMarkerIcon type={type} className="w-8 h-8" />
    );
    return L.divIcon({
        html: iconHTML,
        className: 'bg-transparent border-0',
        iconSize: [32, 32],
        iconAnchor: [16, 32],
        popupAnchor: [0, -32]
    });
};

// Helper to calculate points for a circular arc for the FOV sector
const calculateSectorPoints = (center: L.LatLng, radius: number, azimuth: number, angle: number, segments = 50): [number, number][] => {
  const points: [number, number][] = [[center.lat, center.lng]];
  const startAngle = azimuth - angle / 2;
  const endAngle = azimuth + angle / 2;
  const angleStep = (endAngle - startAngle) / segments;
  
  for (let i = 0; i <= segments; i++) {
    const currentAngle = startAngle + i * angleStep;
    const dest = center.destinationPoint(radius, currentAngle);
    points.push([dest.lat, dest.lng]);
  }
  
  return points;
};


const DrawingLayer: React.FC<{ drawingState: DrawingState }> = ({ drawingState }) => {
    const [mousePos, setMousePos] = useState<L.LatLng | null>(null);

    useMapEvents({
        mousemove(e) {
            setMousePos(e.latlng);
        },
        mouseout() {
            setMousePos(null);
        }
    });

    if (!drawingState.isActive || !drawingState.point || !mousePos) return null;

    const centerLatLng = L.latLng(drawingState.point.coordinates[0], drawingState.point.coordinates[1]);

    // Step 1: Draw direction line
    if (drawingState.step === 1) {
        return <Polyline positions={[centerLatLng, mousePos]} color="orange" dashArray="5, 10" />;
    }

    // Step 2 & 3: Draw sector preview
    const directionEnd = L.latLng(drawingState.directionEnd![0], drawingState.directionEnd![1]);
    const azimuth = centerLatLng.bearingTo(directionEnd);
    
    if (drawingState.step === 2) {
        const mouseAngle = (centerLatLng.bearingTo(mousePos) - azimuth + 360) % 360;
        const symmetricalAngle = Math.abs(mouseAngle > 180 ? mouseAngle - 360 : mouseAngle) * 2;
        const sectorPoints = calculateSectorPoints(centerLatLng, 500, azimuth, symmetricalAngle); // 500m default radius
        return <Polygon positions={sectorPoints} color="orange" fillOpacity={0.4} />;
    }

    if(drawingState.step === 3) {
        const radius = centerLatLng.distanceTo(mousePos);
        const sectorPoints = calculateSectorPoints(centerLatLng, radius, drawingState.azimuth, drawingState.angle);
        return <Polygon positions={sectorPoints} color="orange" fillOpacity={0.4} />;
    }

    return null;
}

const MapEventsHandler: React.FC<{ 
    onClick: (e: L.LeafletMouseEvent) => void;
}> = ({ onClick }) => {
    useMapEvents({
        click(e) { onClick(e); },
    });
    return null;
};

interface MapWrapperProps {
  points: SitePoint[];
  selectedPoint: SitePoint | null;
  onPointSelect: (point: SitePoint | null) => void;
  onPointRightClick: (point: SitePoint) => void;
  showExisting: boolean;
  showPlannable: boolean;
  showFov: boolean;
  drawnSectors: FovSector[];
  drawingState: DrawingState;
  handleMapClick: (event: L.LeafletMouseEvent) => void;
  editingPointId: string | null;
  candidateSector: FovSector | null;
  highlightedSectorId: string | 'candidate' | null;
  onSectorHover: (id: string | 'candidate' | null) => void;
  onSectorDoubleClick: (id: string | 'candidate') => void;
}

export const MapWrapper = React.forwardRef<any, MapWrapperProps>(({ points, selectedPoint, onPointSelect, onPointRightClick, showExisting, showPlannable, showFov, drawnSectors, drawingState, handleMapClick, editingPointId, candidateSector, highlightedSectorId, onSectorHover, onSectorDoubleClick }, ref) => {
  
  const existingPoints = useMemo(() => points.filter(p => p.type === 'existing'), [points]);
  const plannablePoints = useMemo(() => points.filter(p => p.type === 'plannable'), [points]);
  
  const existingIcon = useMemo(() => createDivIcon('existing'), []);
  const plannableIcon = useMemo(() => createDivIcon('plannable'), []);

  const createClusterIcon = (cluster: any, className: string) => {
    return L.divIcon({
      html: `<span class="flex items-center justify-center w-full h-full">${cluster.getChildCount()}</span>`,
      className: `relative rounded-full text-white font-bold text-base ${className}`,
      iconSize: L.point(40, 40, true),
    });
  }

  const renderSector = (sector: FovSector, id: string | 'candidate') => {
      const isEditing = sector.pointId === editingPointId;
      const isHighlighted = highlightedSectorId === id;
      return (
         <Polygon
            key={sector.id}
            positions={sector.points}
            pathOptions={{ 
                color: sector.pointType === 'existing' ? '#2563eb' : '#475569',
                fillColor: sector.pointType === 'existing' ? '#60a5fa' : '#94a3b8',
                fillOpacity: isHighlighted ? 0.7 : 0.4,
                weight: 2,
                dashArray: isEditing && id !== 'candidate' ? '5, 5' : undefined
             }}
            eventHandlers={{
                mouseover: () => onSectorHover(id),
                mouseout: () => onSectorHover(null),
                dblclick: () => onSectorDoubleClick(id)
            }}
        />
      );
  }

  return (
    <MapContainer ref={ref} center={MAP_CENTER} zoom={MAP_ZOOM} className="h-full w-full z-0" scrollWheelZoom={true} zoomControl={false}>
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />

      {showExisting && (
        <MarkerClusterGroup
          chunkedLoading
          iconCreateFunction={(cluster) => createClusterIcon(cluster, 'bg-blue-500/80 border-2 border-white/80')}
          disableClusteringAtZoom={15}
        >
          {existingPoints.map(point => (
            <Marker 
                key={point.id} 
                position={point.coordinates} 
                icon={existingIcon}
                eventHandlers={{
                    click: (e) => {
                        L.DomEvent.stopPropagation(e);
                        onPointSelect(point);
                    },
                    contextmenu: (e) => {
                        L.DomEvent.stopPropagation(e);
                        onPointRightClick(point);
                    },
                }}
            >
              <Popup>{point.name}</Popup>
            </Marker>
          ))}
        </MarkerClusterGroup>
      )}

      {showPlannable && (
        <MarkerClusterGroup
          chunkedLoading
          iconCreateFunction={(cluster) => createClusterIcon(cluster, 'bg-slate-600/80 border-2 border-white/80')}
          disableClusteringAtZoom={15}
        >
          {plannablePoints.map(point => (
            <Marker 
                key={point.id} 
                position={point.coordinates} 
                icon={plannableIcon}
                eventHandlers={{
                    click: (e) => {
                        L.DomEvent.stopPropagation(e);
                        onPointSelect(point);
                    },
                    contextmenu: (e) => {
                        L.DomEvent.stopPropagation(e);
                        onPointRightClick(point);
                    },
                }}
            >
              <Popup>{point.name}</Popup>
            </Marker>
          ))}
        </MarkerClusterGroup>
      )}

        {showFov && drawnSectors
            .filter(sector => (sector.pointType === 'existing' && showExisting) || (sector.pointType === 'plannable' && showPlannable))
            .map(sector => renderSector(sector, sector.id))
        }
        
        {showFov && candidateSector &&
            ((candidateSector.pointType === 'existing' && showExisting) || (candidateSector.pointType === 'plannable' && showPlannable)) &&
            renderSector(candidateSector, 'candidate')
        }


        <DrawingLayer drawingState={drawingState} />
        {selectedPoint && <CircleMarker center={selectedPoint.coordinates} radius={10} pathOptions={{color: 'red', fillColor: 'red', fillOpacity: 0.5}}/>}
        <MapEventsHandler onClick={handleMapClick} />
    </MapContainer>
  );
});

MapWrapper.displayName = 'MapWrapper';