import { powersync } from '../src/powersync/database';
import { migrateLegacyStorageToPowerSync } from '../src/powersync/migratelegacystorage';
import { Scan } from '../types/scan';
import { JournalEntry } from '../types/journal';
import { RoutineLog } from '../types/routine';

const RETENTION_DAYS = 7;

let migrationPromise: Promise<void> | null = null;
function ensureReady(): Promise<void> {
  if (!migrationPromise) {
    migrationPromise = migrateLegacyStorageToPowerSync();
  }
  return migrationPromise;
}

function generateId(prefix = 'entry'): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

// --- SCANS ---
export async function getStoredScans(): Promise<Scan[]> {
  await ensureReady();
  const rows = await powersync.getAll<{ payload: string; image_uri: string | null }>(
    'SELECT payload, image_uri FROM scans ORDER BY created_at DESC'
  );
  return rows.map((row) => ({
    ...(JSON.parse(row.payload) as Scan),
    imageUri: row.image_uri ?? undefined,
  }));
}

export async function saveScan(scan: Scan): Promise<void> {
  await ensureReady();
  const createdAt = (scan as any).createdAt ?? (scan as any).created_at ?? new Date().toISOString();
  await powersync.execute(
    `INSERT OR REPLACE INTO scans (id, created_at, image_uri, image_expires_at, payload)
     VALUES (?, ?, ?, ?, ?)`,
    [
      scan.id,
      createdAt,
      scan.imageUri ?? null,
      scan.imageExpiresAt ?? null,
      JSON.stringify(scan),
    ]
  );
}

export async function deleteScan(id: string): Promise<void> {
  await ensureReady();
  await powersync.execute('DELETE FROM scans WHERE id = ?', [id]);
}

export function imageExpiryDate(d = new Date()): string {
  const e = new Date(d);
  e.setDate(e.getDate() + RETENTION_DAYS);
  return e.toISOString();
}

export async function cleanupExpiredImageReferences(): Promise<void> {
  await ensureReady();
  const nowIso = new Date().toISOString();
  await powersync.execute(
    `UPDATE scans
     SET image_uri = NULL
     WHERE image_expires_at IS NOT NULL
       AND image_expires_at <= ?
       AND image_uri IS NOT NULL`,
    [nowIso]
  );
}

// --- JOURNAL ---
export async function getJournalEntries(): Promise<JournalEntry[]> {
  await ensureReady();
  const rows = await powersync.getAll<{
    id: string;
    created_at: string | null;
    scan_id: string | null;
    sleep: string | null;
    stress: string | null;
    routine_status: string | null;
    notes: string | null;
    payload: string | null;
  }>(
    `SELECT id, created_at, scan_id, sleep, stress, routine_status, notes, payload
     FROM journal_entries
     ORDER BY created_at DESC`
  );

  return rows.map((row) => {
    const parsed = row.payload ? (JSON.parse(row.payload) as Partial<JournalEntry>) : {};
    return {
      ...parsed,
      id: parsed.id ?? row.id,
      createdAt: (parsed as any).createdAt ?? row.created_at ?? new Date().toISOString(),
      sleep: (row.sleep ?? parsed.sleep) as JournalEntry['sleep'],
      stress: (row.stress ?? parsed.stress) as JournalEntry['stress'],
      routineStatus: (row.routine_status ?? (parsed as any).routineStatus) as any,
      notes: row.notes ?? parsed.notes ?? '',
    } as JournalEntry;
  });
}

export async function saveJournalEntry(entry: JournalEntry): Promise<void> {
  await ensureReady();
  const id = (entry as any).id ?? generateId('journal');
  const createdAt = (entry as any).createdAt ?? (entry as any).created_at ?? new Date().toISOString();
  const scanId = (entry as any).scanId ?? (entry as any).scan_id ?? null;
  const sleep = entry.sleep ?? null;
  const stress = entry.stress ?? null;
  const routineStatus = (entry as any).routineStatus ?? (entry as any).routine_status ?? null;
  const notes = entry.notes ?? '';
  const normalized = { ...entry, id, createdAt, notes };

  await powersync.execute(
    `INSERT OR REPLACE INTO journal_entries (
      id, created_at, scan_id, sleep, stress, routine_status, notes, payload
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, createdAt, scanId, sleep, stress, routineStatus, notes, JSON.stringify(normalized)]
  );
}

// --- ROUTINES ---
export async function getRoutineLogs(): Promise<RoutineLog[]> {
  await ensureReady();
  const rows = await powersync.getAll<{ payload: string }>(
    'SELECT payload FROM routine_logs ORDER BY created_at DESC'
  );
  return rows.map((row) => JSON.parse(row.payload) as RoutineLog);
}

export async function saveRoutineLog(log: RoutineLog): Promise<void> {
  await ensureReady();
  const createdAt = (log as any).createdAt ?? (log as any).created_at ?? new Date().toISOString();
  const dateKey = (log as any).date ?? (log as any).date_key ?? null;

  await powersync.execute(
    `INSERT OR REPLACE INTO routine_logs (id, created_at, date_key, payload)
     VALUES (?, ?, ?, ?)`,
    [log.id, createdAt, dateKey, JSON.stringify(log)]
  );
}