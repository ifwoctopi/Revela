import { PowerSyncDatabase } from '@powersync/react-native';
import { AppSchema } from './AppSchema';

export const powersync = new PowerSyncDatabase({
  schema: AppSchema,
  database: {
    dbFilename: 'revela_local.sqlite',
  },
});