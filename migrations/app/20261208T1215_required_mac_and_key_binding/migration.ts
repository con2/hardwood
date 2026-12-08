#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/0004bd8cda92e7fb608d783f2fc9a466541b04f50a551edfa66a187ce33a7b5b/contract';
import endContract from '../../snapshots/0004bd8cda92e7fb608d783f2fc9a466541b04f50a551edfa66a187ce33a7b5b/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/bd4aa229c5776d3dc956090e17724005f7c128710ae2bb3979a3c7e52761fc1b/contract';
import startContract from '../../snapshots/bd4aa229c5776d3dc956090e17724005f7c128710ae2bb3979a3c7e52761fc1b/contract.json' with { type: 'json' };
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
