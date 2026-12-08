#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/ed1048a0f9208488f0510940754c8d54960ed764a74d946373ee123d08c4e64f/contract';
import endContract from '../../snapshots/ed1048a0f9208488f0510940754c8d54960ed764a74d946373ee123d08c4e64f/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/b128c1c21d24e6d75f1e2eef16c7f9d0854c6e2b21778a01a8c227a45884c8d6/contract';
import startContract from '../../snapshots/b128c1c21d24e6d75f1e2eef16c7f9d0854c6e2b21778a01a8c227a45884c8d6/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  // No backfill: these values are key material that only an unlocked GM session can produce. The
  // migration was written before any event was initialised; on a database with rows, setNotNull
  // fails and the transaction rolls back rather than storing unusable placeholders.
  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'event',
        column: col('gm_public_key', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.setNotNull({ schema: 'public', table: 'event', column: 'gm_public_key' }),
      this.addColumn({
        schema: 'public',
        table: 'user',
        column: col('invitation_token_wrap', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.setNotNull({ schema: 'public', table: 'user', column: 'invitation_token_wrap' }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
