// Byte fixtures for the picture adapters' tests: the headers of a PNG, a JPEG and the three kinds of WebP.
const ascii = (text: string) => [...text].map((char) => char.charCodeAt(0));
const u32 = (value: number) => [(value >>> 24) & 255, (value >>> 16) & 255, (value >>> 8) & 255, value & 255];
const le24 = (value: number) => [value & 255, (value >> 8) & 255, (value >> 16) & 255];

// A PNG header for 336 x 480.
export const PNG = Uint8Array.from([0x89, ...ascii("PNG"), 0x0d, 0x0a, 0x1a, 0x0a, ...u32(13), ...ascii("IHDR"), ...u32(336), ...u32(480), 8, 6, 0, 0, 0]);
// A WebP of each kind that the wiki serves under a `.jpg` name: lossy (VP8), lossless (VP8L) and extended (VP8X), each 2188 x 3097.
const riff = (chunk: string, payload: number[]) => Uint8Array.from([...ascii("RIFF"), ...u32(0), ...ascii("WEBP"), ...ascii(chunk), 0, 0, 0, 0, ...payload]);
export const WEBP_LOSSY = riff("VP8 ", [0, 0, 0, 0x9d, 0x01, 0x2a, 2188 & 255, 2188 >> 8, 3097 & 255, 3097 >> 8, 0, 0, 0, 0]);
const bits = ((3097 - 1) << 14) | (2188 - 1);
export const WEBP_LOSSLESS = riff("VP8L", [0x2f, bits & 255, (bits >> 8) & 255, (bits >> 16) & 255, (bits >> 24) & 255, 0, 0, 0, 0, 0, 0, 0, 0]);
export const WEBP_EXTENDED = riff("VP8X", [0, 0, 0, 0, ...le24(2188 - 1), ...le24(3097 - 1), 0, 0, 0, 0]);
// A JPEG header: SOI, an APP0 segment, then a frame header of 781 rows by 546 columns.
export const JPEG = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x04, 0x00, 0x00, 0xff, 0xc0, 0x00, 0x11, 0x08, 0x03, 0x0d, 0x02, 0x22, 0x03, 0, 0, 0, 0, 0, 0, 0, 0, 0]);

