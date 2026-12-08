#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/69290de9531606a653f786bc71f04ea16023c6f388c9b4b4962fa23f231d16e7/contract';
import endContract from '../../snapshots/69290de9531606a653f786bc71f04ea16023c6f388c9b4b4962fa23f231d16e7/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/ef0409578add6a994d46b8944ceb48ef7f2efd631de3b77ee3747527930a2e0f/contract';
import startContract from '../../snapshots/ef0409578add6a994d46b8944ceb48ef7f2efd631de3b77ee3747527930a2e0f/contract.json' with { type: 'json' };
import { Migration, MigrationCLI } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.setNotNull({ schema: 'public', table: 'encrypted_record', column: 'mac' }),
      this.setNotNull({ schema: 'public', table: 'user', column: 'public_key_binding' }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
