import { column, Schema, Table } from '@powersync/react-native';

const scans = new Table(
  {
    created_at: column.text,
    image_uri: column.text,
    image_expires_at: column.text,
    payload: column.text,
  },
  {
    localOnly: true,
    indexes: {
      created: ['created_at'],
      expires: ['image_expires_at'],
    },
  }
);

const journal_entries = new Table(
  {
    created_at: column.text,
    scan_id: column.text,
    sleep: column.text,
    stress: column.text,
    routine_status: column.text,
    notes: column.text,
    payload: column.text,
  },
  {
    localOnly: true,
    indexes: {
      created: ['created_at'],
    },
  }
);

const routine_logs = new Table(
  {
    created_at: column.text,
    date_key: column.text,
    payload: column.text,
  },
  {
    localOnly: true,
    indexes: {
      created: ['created_at'],
    },
  }
);

export const AppSchema = new Schema({
  scans,
  journal_entries,
  routine_logs,
});

export type Database = (typeof AppSchema)['types'];
export type ScanRecord = Database['scans'];
export type JournalEntryRecord = Database['journal_entries'];
export type RoutineLogRecord = Database['routine_logs'];