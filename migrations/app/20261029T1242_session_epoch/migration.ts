#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/758d445bf29b3859f03b95e8a0d4e1e10a62e86fcf8ad8d936540fa78c74602c/contract';
import startContract from '../../snapshots/758d445bf29b3859f03b95e8a0d4e1e10a62e86fcf8ad8d936540fa78c74602c/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/f1fda942be0e8b1aa3d294262fd09a6aa4ffea79874fcaea77cca2ea89567f40/contract';
import endContract from '../../snapshots/f1fda942be0e8b1aa3d294262fd09a6aa4ffea79874fcaea77cca2ea89567f40/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, lit } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'user',
        column: col('session_epoch', 'int4', {
          notNull: true,
          default: lit(0),
          codecRef: { codecId: 'pg/int4@1' },
        }),
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
