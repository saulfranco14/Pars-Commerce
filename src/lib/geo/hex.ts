import "server-only";

import { cellToBoundary, gridDisk, latLngToCell } from "h3-js";

export interface HexPoint {
  lat: number;
  lng: number;
}

/** About 0.85 km² each around Chimalhuacán: small enough to walk, big enough to hold several businesses. */
const DELIVERY_RESOLUTION = 8;

export function cellOf(point: HexPoint): string {
  return latLngToCell(point.lat, point.lng, DELIVERY_RESOLUTION);
}

/** The cell of a point and its six neighbours, centre first. */
export function zoneCellsAround(point: HexPoint): string[] {
  return gridDisk(cellOf(point), 1);
}

/** Corners as [lat, lng], ready for Leaflet: the browser never loads h3. */
export function cellPolygon(cell: string): Array<[number, number]> {
  return cellToBoundary(cell);
}
