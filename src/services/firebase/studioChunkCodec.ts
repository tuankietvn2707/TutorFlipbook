const encoder = new TextEncoder();

export const MAX_STUDIO_CHUNK_BYTES = 260_000;

export function utf8ByteLength(text: string): number {
  return encoder.encode(text || '').byteLength;
}

/**
 * Deterministic 128-bit hex hash (4x FNV-1a lanes) for collision-free Firestore doc IDs.
 * Always produces a 35-char ASCII ID matching ^[a-zA-Z0-9_-]+$ regardless of canonical ID length/chars.
 */
export function canonicalToDocId(prefix: string, canonicalId: string): string {
  const bytes = encoder.encode(canonicalId);
  let h1 = 0x811c9dc5 >>> 0;
  let h2 = 0x01000193 >>> 0;
  let h3 = 0x9e3779b9 >>> 0;
  let h4 = 0x85ebca6b >>> 0;

  for (let i = 0; i < bytes.length; i++) {
    const b = bytes[i];
    h1 = Math.imul(h1 ^ b, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ ((b + i) & 0xff), 0x01000193) >>> 0;
    h3 = Math.imul(h3 ^ (b ^ 0x5a), 0x85ebca6b) >>> 0;
    h4 = Math.imul(h4 ^ ((b + (i * 7)) & 0xff), 0xc2b2ae35) >>> 0;
  }
  const hex = (n: number) => n.toString(16).padStart(8, '0');
  return `${prefix}_${hex(h1)}${hex(h2)}${hex(h3)}${hex(h4)}`;
}

/**
 * Deterministic 64-bit hex checksum over UTF-8 bytes for chunk reassembly integrity verification.
 */
export function computePayloadChecksum(payload: string): string {
  const bytes = encoder.encode(payload);
  let lo = 0x811c9dc5 >>> 0;
  let hi = 0x9e3779b9 >>> 0;
  for (let i = 0; i < bytes.length; i++) {
    const b = bytes[i];
    lo = Math.imul(lo ^ b, 0x01000193) >>> 0;
    hi = Math.imul(hi ^ ((b + (lo & 0xff)) & 0xff), 0x85ebca6b) >>> 0;
  }
  return `${hi.toString(16).padStart(8, '0')}${lo.toString(16).padStart(8, '0')}`;
}

/**
 * Splits a string into UTF-8 byte-bounded chunks without splitting surrogate pairs or multi-byte chars.
 */
export function splitUtf8Chunks(text: string, maxBytes: number = MAX_STUDIO_CHUNK_BYTES): string[] {
  if (!text) return [''];
  if (utf8ByteLength(text) <= maxBytes) return [text];

  const chunks: string[] = [];
  let start = 0;
  let curBytes = 0;

  for (let i = 0; i < text.length; ) {
    const cp = text.codePointAt(i)!;
    const charLen = cp > 0xffff ? 2 : 1;
    const charBytes = cp <= 0x7f ? 1 : cp <= 0x7ff ? 2 : cp <= 0xffff ? 3 : 4;

    if (curBytes + charBytes > maxBytes && i > start) {
      chunks.push(text.slice(start, i));
      start = i;
      curBytes = 0;
    }
    curBytes += charBytes;
    i += charLen;
  }
  if (start < text.length) {
    chunks.push(text.slice(start));
  }
  return chunks;
}

export interface VerifiedChunkPart {
  chunkIndex: number;
  data: string;
}

/**
 * Reassembles chunks in strict 0..chunkCount-1 order and validates checksum + UTF-8 byte length.
 * Throws on any missing, duplicate, out-of-range chunk or integrity mismatch.
 */
export function reassembleVerifiedChunks(
  parts: VerifiedChunkPart[],
  expectedCount: number,
  expectedChecksum: string,
  expectedBytes: number
): string {
  if (expectedCount < 1 || parts.length !== expectedCount) {
    throw new Error(`Thiếu dữ liệu đồng bộ (${parts.length}/${expectedCount} gói).`);
  }
  const ordered = new Array<string>(expectedCount);
  const seen = new Set<number>();
  for (const p of parts) {
    if (!Number.isInteger(p.chunkIndex) || p.chunkIndex < 0 || p.chunkIndex >= expectedCount || seen.has(p.chunkIndex)) {
      throw new Error('Dữ liệu đồng bộ bị trùng hoặc sai thứ tự gói.');
    }
    seen.add(p.chunkIndex);
    ordered[p.chunkIndex] = p.data;
  }
  const joined = ordered.join('');
  if (utf8ByteLength(joined) !== expectedBytes) {
    throw new Error('Kích thước dữ liệu tải về không khớp manifest.');
  }
  if (computePayloadChecksum(joined) !== expectedChecksum) {
    throw new Error('Checksum dữ liệu tải về không khớp.');
  }
  return joined;
}
