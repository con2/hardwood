#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/758d445bf29b3859f03b95e8a0d4e1e10a62e86fcf8ad8d936540fa78c74602c/contract';
import endContract from '../../snapshots/758d445bf29b3859f03b95e8a0d4e1e10a62e86fcf8ad8d936540fa78c74602c/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/ed1048a0f9208488f0510940754c8d54960ed764a74d946373ee123d08c4e64f/contract';
import startContract from '../../snapshots/ed1048a0f9208488f0510940754c8d54960ed764a74d946373ee123d08c4e64f/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'user',
        column: col('public_key_binding', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
