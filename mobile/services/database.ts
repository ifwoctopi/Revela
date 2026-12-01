import { PowerSyncDatabase, Schema, Table, column } from '@powersync/react-native';

const journals = new Table({
  created_at: column.text,
  sleep: column.text,
  stress: column.text,
  routine_status: column.text,
  new_product: column.integer,
  notes: column.text,
  scan_summary: column.text, 
  recommendations: column.text
});

const scans = new Table({
  created_at: column.text,
  image_uri: column.text,
  acne_score: column.integer,
  hydration_score: column.integer,
  overall_health: column.text
});

const routines = new Table({
  created_at: column.text,
  name: column.text,
  steps: column.text, // Store as a stringified JSON array, or create a separate routine_steps table
  is_active: column.integer
});

export const AppSchema = new Schema({
  journals,
  scans,
  routines
});

export const db = new PowerSyncDatabase({
  schema: AppSchema,
  database: { dbFilename: 'revela_local.sqlite' }
});