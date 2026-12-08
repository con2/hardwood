#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/095c97c1f4a7a3a9c4051a1c6ad9d4dbf50136a14172c75e84bd95a9bedce3bd/contract';
import startContract from '../../snapshots/095c97c1f4a7a3a9c4051a1c6ad9d4dbf50136a14172c75e84bd95a9bedce3bd/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/bd4aa229c5776d3dc956090e17724005f7c128710ae2bb3979a3c7e52761fc1b/contract';
import endContract from '../../snapshots/bd4aa229c5776d3dc956090e17724005f7c128710ae2bb3979a3c7e52761fc1b/contract.json' with { type: 'json' };
import { Migration, MigrationCLI } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [];
  }
}

MigrationCLI.run(import.meta.url, M);
