import AsyncStorage from '@react-native-async-storage/async-storage';
import { powersync } from './database';

const LEGACY_KEYS = {
  SCANS: '@revela/scans',
  JOURNAL: '@revela/journal',
  ROUTINES: '@revela/routine_logs',
} as const;

const MIGRATION_FLAG = '@revela/powersync_migrated_v1';

function generateId(prefix = 'item'): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

async function readLegacyArray<T>(key: string): Promise<T[]> {
  const raw = await AsyncStorage.getItem(key);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function migrateLegacyStorageToPowerSync(): Promise<void> {
  const done = await AsyncStorage.getItem(MIGRATION_FLAG);
  if (done === 'true') return;

  const [scans, journal, routines] = await Promise.all([
    readLegacyArray<any>(LEGACY_KEYS.SCANS),
    readLegacyArray<any>(LEGACY_KEYS.JOURNAL),
    readLegacyArray<any>(LEGACY_KEYS.ROUTINES),
  ]);

  await powersync.writeTransaction(async (tx) => {
    for (const s of scans) {
      await tx.execute(
        `INSERT OR IGNORE INTO scans (id, created_at, image_uri, image_expires_at, payload)
         VALUES (?, ?, ?, ?, ?)`,
        [
          s?.id ?? generateId('scan'),
          s?.createdAt ?? s?.created_at ?? new Date().toISOString(),
          s?.imageUri ?? s?.image_uri ?? null,
          s?.imageExpiresAt ?? s?.image_expires_at ?? null,
          JSON.stringify(s ?? {}),
        ]
      );
    }

    for (const j of journal) {
      await tx.execute(
        `INSERT OR IGNORE INTO journal_entries (
          id, created_at, scan_id, sleep, stress, routine_status, notes, payload
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          j?.id ?? generateId('journal'),
          j?.createdAt ?? j?.created_at ?? new Date().toISOString(),
          j?.scanId ?? j?.scan_id ?? null,
          j?.sleep ?? null,
          j?.stress ?? null,
          j?.routineStatus ?? j?.routine_status ?? null,
          j?.notes ?? '',
          JSON.stringify(j ?? {}),
        ]
      );
    }

    for (const r of routines) {
      await tx.execute(
        `INSERT OR IGNORE INTO routine_logs (id, created_at, date_key, payload)
         VALUES (?, ?, ?, ?)`,
        [
          r?.id ?? generateId('routine'),
          r?.createdAt ?? r?.created_at ?? new Date().toISOString(),
          r?.date ?? r?.date_key ?? null,
          JSON.stringify(r ?? {}),
        ]
      );
    }
  });

  const [scanCount, journalCount, routineCount] = await Promise.all([
    powersync.get<{ count: number }>('SELECT COUNT(*) as count FROM scans'),
    powersync.get<{ count: number }>('SELECT COUNT(*) as count FROM journal_entries'),
    powersync.get<{ count: number }>('SELECT COUNT(*) as count FROM routine_logs'),
  ]);

  if (
    (scanCount?.count ?? 0) >= scans.length &&
    (journalCount?.count ?? 0) >= journal.length &&
    (routineCount?.count ?? 0) >= routines.length
  ) {
    await AsyncStorage.setItem(MIGRATION_FLAG, 'true');
    // Once verified in PowerSync DevTools, uncomment below to remove legacy AsyncStorage data:
    // await AsyncStorage.multiRemove([LEGACY_KEYS.SCANS, LEGACY_KEYS.JOURNAL, LEGACY_KEYS.ROUTINES]);
  }
}