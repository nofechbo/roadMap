/**
 * Decodes a Polyline6-encoded string into an array of [lng, lat] coordinates.
 *
 * Valhalla returns route shapes as a compact encoded string rather than a raw
 * coordinate array. This is called "Polyline6" encoding — it stores coordinate
 * deltas as a compressed ASCII string, using 1e6 precision (6 decimal places).
 *
 * This decoder turns that string back into plain [lng, lat] pairs that can be
 * used directly as GeoJSON LineString coordinates.
 */

import { LngLat } from "../types";

const PRECISION_FACTOR = 1e6;
// Each coordinate value is split into 5-bit chunks before encoding.
const CHUNK_BITS = 5;
// If the 6th bit of a chunk is set (0x20 = 0b00100000), more chunks follow
// for the current coordinate value.
const CONTINUATION_BIT = 0x20;
// Mask to extract only the lower 5 bits from a chunk (0x1f = 0b00011111).
const CHUNK_MASK = 0x1f;
// The encoder adds 63 to every chunk to shift values into printable ASCII
// range. We subtract it to get back the original chunk value.
const ASCII_OFFSET = 63;

export function decodePolyline6(encoded: string): LngLat[] {
  let index = 0;
  let lat = 0; // running total — each decoded value is a delta from the previous
  let lng = 0;
  const coords: LngLat[] = [];

  while (index < encoded.length) {
    // decode latitude delta
    let result = 0;
    let shift = 0;
    let b: number;
    do {
      b = encoded.charCodeAt(index++) - ASCII_OFFSET;
      result |= (b & CHUNK_MASK) << shift;
      shift += CHUNK_BITS;
    } while (b >= CONTINUATION_BIT);
    // Zigzag decode: the sign was encoded in the least-significant bit.
    lat += result & 1 ? ~(result >> 1) : result >> 1;

    // decode longitude delta (same steps)
    result = 0;
    shift = 0;
    do {
      b = encoded.charCodeAt(index++) - ASCII_OFFSET;
      result |= (b & CHUNK_MASK) << shift;
      shift += CHUNK_BITS;
    } while (b >= CONTINUATION_BIT);
    lng += result & 1 ? ~(result >> 1) : result >> 1;

    // Divide by the precision factor to recover floating-point degrees,
    // and push as [lng, lat] to match GeoJSON / MapLibre convention.
    coords.push([lng / PRECISION_FACTOR, lat / PRECISION_FACTOR]);
  }

  return coords;
}
