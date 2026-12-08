#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/0af914e242f094e5427d4bf9cf299c6abde42ae0c15a9f7a4f6bd933bc93b964/contract';
import endContract from '../../snapshots/0af914e242f094e5427d4bf9cf299c6abde42ae0c15a9f7a4f6bd933bc93b964/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/f1fda942be0e8b1aa3d294262fd09a6aa4ffea79874fcaea77cca2ea89567f40/contract';
import startContract from '../../snapshots/f1fda942be0e8b1aa3d294262fd09a6aa4ffea79874fcaea77cca2ea89567f40/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'encrypted_record',
        column: col('mac', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
