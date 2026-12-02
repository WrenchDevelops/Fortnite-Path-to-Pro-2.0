import 'server-only';

import { randomUUID } from 'node:crypto';
import { GetObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import { getR2Storage } from '../r2';
import { MAX_REPORT_EVIDENCE_BYTES } from './reports';

export class EvidenceError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

const evidenceKeyPattern = /^report-evidence\/([a-zA-Z0-9_-]+)\/([a-f0-9-]{36})\.(png|jpg|webp)$/;

function imageType(bytes: Uint8Array) {
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return 'image/png';
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (bytes.length >= 12 && bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50) return 'image/webp';
  return null;
}

/** Store a private report-evidence screenshot for later admin review. */
export async function storeReportEvidence(uid: string, file: File) {
  if (file.size <= 0 || file.size > MAX_REPORT_EVIDENCE_BYTES) {
    throw new EvidenceError('Choose a PNG, JPG, or WebP image under 5 MB.');
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = imageType(bytes);
  if (!type) throw new EvidenceError('Choose a PNG, JPG, or WebP image under 5 MB.');
  const extension = type === 'image/png' ? 'png' : type === 'image/webp' ? 'webp' : 'jpg';
  const key = `report-evidence/${uid}/${randomUUID()}.${extension}`;
  try {
    const { bucket, client } = getR2Storage();
    await client.send(new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: bytes,
      ContentType: type,
      CacheControl: 'private, no-store',
    }));
  } catch (error) {
    if (error instanceof EvidenceError) throw error;
    if (error instanceof Error && /R2 storage is not configured/i.test(error.message)) {
      throw new EvidenceError('Evidence uploads are unavailable right now. Paste a Fortnite Tracker link instead.', 503);
    }
    throw error;
  }
  return key;
}

export function ownedEvidenceKey(uid: string, key: unknown) {
  if (typeof key !== 'string' || !evidenceKeyPattern.test(key)) return null;
  const match = evidenceKeyPattern.exec(key);
  if (!match || match[1] !== uid) return null;
  return key;
}

/** Admin-only read of a stored evidence object. */
export async function readReportEvidence(key: string) {
  if (!evidenceKeyPattern.test(key)) return null;
  const { bucket, client } = getR2Storage();
  try {
    const object = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
    if (!object.Body) return null;
    const bytes = new Uint8Array(await object.Body.transformToByteArray());
    const type = object.ContentType || imageType(bytes) || 'application/octet-stream';
    return { bytes, type };
  } catch {
    return null;
  }
}
