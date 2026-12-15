import React from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useThemeStore } from '@renderer/stores/Theme';
import type { ISpatialMapItem } from '../../spatial';
import styles from './styles.module.css';

interface ISpatialMapProps {
  items: ISpatialMapItem[];
}

const getFeatureLabel = (properties: unknown, fallback: string) => {
  if (!properties || typeof properties !== 'object') return fallback;
  for (const key of ['label', 'name', 'title'] as const) {
    const value = (properties as Partial<Record<typeof key, unknown>>)[key];
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return fallback;
};

const bindLabel = (layer: L.Layer, label: string, pointLabelCounts: Map<string, number>) => {
  if (layer instanceof L.LayerGroup) {
    layer.eachLayer((child) => bindLabel(child, label, pointLabelCounts));
    return;
  }
  let offset = 3;
  if (layer instanceof L.Marker) {
    const { lat, lng } = layer.getLatLng();
    const key = `${lat}:${lng}`;
    const index = pointLabelCounts.get(key) ?? 0;
    pointLabelCounts.set(key, index + 1);
    offset = 10 + index * 32;
  }

  const text = document.createElement('span');
  text.textContent = label;
  layer.bindTooltip(text, {
    permanent: true,
    direction: 'bottom',
    offset: [0, offset],
    className: styles.label,
  });
};

const SpatialMap = ({ items }: ISpatialMapProps) => {
  const {
    tableInfo: { data: theme, tab: { ascentColor } },
  } = useThemeStore((state) => state.activeTheme);
  const mapElementRef = React.useRef<HTMLDivElement>(null);
  const mapRef = React.useRef<L.Map>(null);

  React.useEffect(() => {
    if (!mapElementRef.current) return;

    const map = L.map(mapElementRef.current, {
      attributionControl: true,
      maxZoom: 30,
      preferCanvas: true,
      zoomControl: true,
    }).setView([0, 0], 2);
    mapRef.current = map;
    L.tileLayer('https://{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}', {
      subdomains: ['mt0','mt1','mt2','mt3'],
      maxZoom: 22,
    }).addTo(map);

    return () => {
      mapRef.current = null;
      map.remove();
    };
  }, []);

  React.useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const layers = L.featureGroup().addTo(map);
    const pointLabelCounts = new Map<string, number>();
    for (const { geoJson, label } of items) {
      try {
        L.geoJSON(geoJson, {
          pointToLayer: (_, latLng) =>
            L.marker(latLng, {
              icon: L.divIcon({
                className: styles.pointMarker,
                html: '<span></span>',
                iconAnchor: [12, 12],
                iconSize: [24, 24],
              }),
            }),
          style: {
            color: ascentColor,
            fillColor: theme.bar.color,
            fillOpacity: 0.24,
            weight: 3,
          },
          onEachFeature: (feature, layer) =>
            bindLabel(layer, getFeatureLabel(feature.properties, label), pointLabelCounts),
        }).addTo(layers);
      } catch {
        // One malformed value should not prevent displaying the other selected cells.
      }
    }

    const frame = window.requestAnimationFrame(() => {
      map.invalidateSize();
      const bounds = layers.getBounds();
      if (bounds.isValid()) map.fitBounds(bounds, { maxZoom: 16, padding: [24, 32] });
    });

    return () => {
      window.cancelAnimationFrame(frame);
      layers.remove();
    };
  }, [items, ascentColor, theme.bar.color]);

  return (
    <div
      ref={mapElementRef}
      className={styles.map}
      style={
        {
          '--reference-map-background': theme.bar.backgroundColor,
          '--reference-map-border-color': theme.bar.borderColor,
          '--reference-map-color': theme.bar.color,
        } as React.CSSProperties
      }
    />
  );
};

export default SpatialMap;
