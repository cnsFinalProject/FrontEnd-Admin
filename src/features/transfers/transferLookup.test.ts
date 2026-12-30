import assert from 'node:assert/strict';
import { test } from 'node:test';
import { apiError } from '../../api/client.ts';
import { findTransfer, isNotFound } from './transferLookup.ts';

test('빈 값과 50자를 넘는 값은 보내지 않고 앞 결과를 지우며, 기다리는 동안 같은 번호는 한 번만 보낸다', () => {
  const log: string[] = [];
  const lookup = {
    isPending: false,
    variables: undefined as string | undefined,
    mutate(requestNo: string) {
      log.push(requestNo);
      this.isPending = true;
      this.variables = requestNo;
    },
    reset: () => log.push('비움'),
  };
  assert.match(findTransfer(lookup, '  ') ?? '', /입력해 주세요/);
  assert.equal(findTransfer(lookup, ' T-1 '), null);
  findTransfer(lookup, 'T-1');
  findTransfer(lookup, 'T-2');
  lookup.isPending = false;
  findTransfer(lookup, 'T-2');
  assert.match(findTransfer(lookup, 'T'.repeat(51)) ?? '', /50자까지/);
  assert.equal(findTransfer(lookup, 'T'.repeat(50)), null);
  assert.deepEqual(log, ['비움', 'T-1', 'T-2', 'T-2', '비움', 'T'.repeat(50)]);
});

test('없는 번호만 0건으로 본다', () => {
  assert.equal(isNotFound(apiError('TRANSFER_NOT_FOUND', '', 404)), true);
  assert.equal(isNotFound(apiError('NOT_FOUND', '', 404)), false);
  assert.equal(isNotFound(apiError('UPSTREAM_UNAVAILABLE', '', 503)), false);
  assert.equal(isNotFound(null), false);
});
