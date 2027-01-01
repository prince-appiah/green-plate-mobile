import Mapbox, { StyleURL } from "@rnmapbox/maps";

export type LngLat = [number, number]; // [longitude, latitude]

const accessToken = process.env.EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN;

if (accessToken) {
  Mapbox.setAccessToken(accessToken);
} else {
  console.warn("EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN is not set; maps will not load.");
}

export const MAP_STYLES = {
  standard: StyleURL.Street,
  satellite: StyleURL.SatelliteStreet,
} as const;

// San Francisco, used until the user's location or listings are known
export const DEFAULT_CENTER: LngLat = [-122.4324, 37.78825];

/** Convert a react-native-maps style longitude delta to a Mapbox zoom level. */
export function deltaToZoom(longitudeDelta: number): number {
  return Math.log2(360 / longitudeDelta);
}

/** South-west and north-east corners that enclose all coordinates. */
export function getBounds(coordinates: LngLat[]): { sw: LngLat; ne: LngLat } {
  const lngs = coordinates.map(([lng]) => lng);
  const lats = coordinates.map(([, lat]) => lat);
  return {
    sw: [Math.min(...lngs), Math.min(...lats)],
    ne: [Math.max(...lngs), Math.max(...lats)],
  };
}

export { Mapbox };
