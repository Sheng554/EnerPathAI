/** Client-side upload rules (FR-011, NFR-022). Files are validated before any adapter call. */
export const ACCEPTED_UPLOAD_TYPES = ['application/pdf', 'image/png', 'image/jpeg', 'text/csv'] as const;
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

export type UploadRejection = 'UNSUPPORTED_TYPE' | 'TOO_LARGE' | 'EMPTY';

export function validateUpload(file: { type: string; size: number; name: string }): UploadRejection | null {
  if (file.size === 0) return 'EMPTY';
  const type = file.type || (file.name.toLowerCase().endsWith('.csv') ? 'text/csv' : '');
  if (!(ACCEPTED_UPLOAD_TYPES as readonly string[]).includes(type)) return 'UNSUPPORTED_TYPE';
  if (file.size > MAX_UPLOAD_BYTES) return 'TOO_LARGE';
  return null;
}

export const UPLOAD_REJECTION_MESSAGE: Record<UploadRejection, string> = {
  UNSUPPORTED_TYPE: 'Unsupported file type. Use PDF, PNG, JPEG or CSV.',
  TOO_LARGE: 'File is larger than 10 MB.',
  EMPTY: 'File is empty.',
};
