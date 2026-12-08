#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/095c97c1f4a7a3a9c4051a1c6ad9d4dbf50136a14172c75e84bd95a9bedce3bd/contract';
import endContract from '../../snapshots/095c97c1f4a7a3a9c4051a1c6ad9d4dbf50136a14172c75e84bd95a9bedce3bd/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/0af914e242f094e5427d4bf9cf299c6abde42ae0c15a9f7a4f6bd933bc93b964/contract';
import startContract from '../../snapshots/0af914e242f094e5427d4bf9cf299c6abde42ae0c15a9f7a4f6bd933bc93b964/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, primaryKey } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'feedback',
        columns: [
          col('ciphertext', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('gm_key_wrap', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('mac', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
