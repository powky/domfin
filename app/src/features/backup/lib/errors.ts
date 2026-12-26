import { ApiError } from '@/services/api/client';

import { backupErrorCodes, type BackupErrorCode } from '../types';

/** The code of a failed call: domfin-api's, or `offline` when it didn't answer. */
export function backupErrorOf(error: unknown): BackupErrorCode {
  if (!(error instanceof ApiError)) return 'offline';
  try {
    const { error: code } = JSON.parse(error.message) as { error?: string };
    const known = backupErrorCodes.find((candidate) => candidate === code);
    if (known) return known;
  } catch {
    // Not JSON: domfin-api failed some other way.
  }
  return 'backup_failed';
}
