import type * as LeafletNS from 'leaflet';

export type MapLayerStyle = 'modern' | 'satellite';

/**
 * Crea capas modernas gratuitas (sin API Key) verificadas visualmente:
 * - 'modern': Esri World Topo Map (estética limpia, moderna y muy legible)
 * - 'satellite': Esri World Imagery (vista aérea HD) + etiquetas transparentes de vías y lugares
 */
export function createMapTileLayers(L: typeof LeafletNS) {
  const modernLayer = L.tileLayer(
    'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}',
    {
      maxZoom: 19,
      attribution: 'Tiles &copy; Esri &mdash; Esri, HERE, Garmin, OpenStreetMap',
    }
  );

  const satelliteImagery = L.tileLayer(
    'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    {
      maxZoom: 19,
      attribution: 'Imagery &copy; Esri',
    }
  );

  const satelliteRoads = L.tileLayer(
    'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}',
    {
      maxZoom: 19,
      pane: 'overlayPane',
      opacity: 0.9,
    }
  );

  const satellitePlaces = L.tileLayer(
    'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
    {
      maxZoom: 19,
      pane: 'overlayPane',
    }
  );

  const satelliteGroup = L.layerGroup([
    satelliteImagery,
    satelliteRoads,
    satellitePlaces,
  ]);

  return { modernLayer, satelliteGroup };
}

export function createEcoPinIcon(L: typeof LeafletNS, pulse = true) {
  return L.divIcon({
    className: 'ecobooking-map-pin',
    html: `<div style="position:relative;width:36px;height:36px;transform:translate(-50%,-100%);display:flex;align-items:center;justify-content:center;">
      ${
        pulse
          ? `<span style="position:absolute;bottom:-4px;width:22px;height:22px;border-radius:9999px;background:rgba(16,185,129,0.35);animation:ecobooking-ping 1.8s cubic-bezier(0,0,0.2,1) infinite;"></span>`
          : ''
      }
      <div style="position:relative;z-index:2;width:30px;height:30px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:linear-gradient(135deg,#10b981,#047857);border:3px solid #ffffff;box-shadow:0 6px 16px rgba(6,78,59,0.42);display:flex;align-items:center;justify-content:center;">
        <div style="width:9px;height:9px;border-radius:9999px;background:#ffffff;box-shadow:inset 0 1px 2px rgba(0,0,0,0.15);"></div>
      </div>
    </div>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}
