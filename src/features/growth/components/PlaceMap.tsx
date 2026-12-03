"use client";

import "leaflet/dist/leaflet.css";

import { useEffect, useMemo } from "react";
import { divIcon } from "leaflet";
import { CircleMarker, MapContainer, Marker, TileLayer, useMap, useMapEvents } from "react-leaflet";

import { MAP_TILES } from "@/features/growth/constants/mapColors";

import type { GeoPoint, MapPin, PlaceMapProps } from "@/features/growth/interfaces/leadPlace";

const PIN = { width: 40, height: 50 };
const CENTER: GeoPoint = { lat: 19.42, lng: -98.95 };

function pinIcon(pin: MapPin) {
  // Digits or a letter only: the label never comes from a person's text.
  const label = (pin.label ?? "").replace(/[^0-9A-Z]/g, "").slice(0, 2);
  const inner = label
    ? `<text x="20" y="25" text-anchor="middle" font-size="15" font-weight="800" fill="#fff">${label}</text>`
    : '<circle cx="20" cy="20" r="7" fill="#fff"/>';
  return divIcon({
    className: "",
    iconSize: [PIN.width, PIN.height],
    iconAnchor: [PIN.width / 2, PIN.height],
    html: `<svg width="${PIN.width}" height="${PIN.height}" viewBox="0 0 40 50" aria-hidden="true"><path d="M20 49C9 35 2 28 2 19a18 18 0 0 1 36 0c0 9-7 16-18 30z" fill="${pin.active ? "#2f74e0" : "#0f1c33"}" stroke="#fff" stroke-width="2"/>${inner}</svg>`,
  });
}

/** Keeps every pin (and the person) in view as they change. */
function Fit({ points }: { points: GeoPoint[] }) {
  const map = useMap();
  const key = points.map((point) => `${point.lat.toFixed(5)},${point.lng.toFixed(5)}`).join("|");
  useEffect(() => {
    if (!points.length) return;
    if (points.length === 1) map.setView([points[0].lat, points[0].lng], 17);
    else map.fitBounds(points.map((point) => [point.lat, point.lng] as [number, number]), { padding: [44, 44], maxZoom: 17 });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` is the points by value.
  }, [map, key]);
  return null;
}

function TapToMove({ onMove }: { onMove: (point: GeoPoint) => void }) {
  useMapEvents({ click: (event) => onMove({ lat: event.latlng.lat, lng: event.latlng.lng }) });
  return null;
}

/** A small map with one or a few pins and where the phone is. With `onMove`, tapping or dragging places the pin. */
export default function PlaceMap({ pins, me, onMove, onPick, className = "", ariaLabel }: PlaceMapProps) {
  const points = useMemo(() => [...pins, ...(me ? [me] : [])].map(({ lat, lng }) => ({ lat, lng })), [pins, me]);
  return (
    <div role="group" aria-label={ariaLabel} className={`isolate overflow-hidden ${className}`}>
      <MapContainer center={[points[0]?.lat ?? CENTER.lat, points[0]?.lng ?? CENTER.lng]} zoom={points.length ? 16 : 12} scrollWheelZoom={false} zoomControl={false} className="h-full w-full">
        <TileLayer url={MAP_TILES.url} attribution={MAP_TILES.attribution} />
        <Fit points={points} />
        {onMove ? <TapToMove onMove={onMove} /> : null}
        {me ? <CircleMarker center={[me.lat, me.lng]} radius={8} pathOptions={{ color: "#ffffff", weight: 3, fillColor: "#2f74e0", fillOpacity: 1 }} /> : null}
        {pins.map((pin) => (
          <Marker
            key={pin.id}
            position={[pin.lat, pin.lng]}
            icon={pinIcon(pin)}
            zIndexOffset={pin.active ? 1000 : 0}
            draggable={Boolean(onMove)}
            eventHandlers={{
              ...(onPick ? { click: () => onPick(pin.id) } : {}),
              ...(onMove ? { dragend: (event) => { const at = event.target.getLatLng() as GeoPoint; onMove({ lat: at.lat, lng: at.lng }); } } : {}),
            }}
          />
        ))}
      </MapContainer>
    </div>
  );
}
