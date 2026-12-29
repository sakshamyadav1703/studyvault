import { test } from 'node:test'
import assert from 'node:assert/strict'
import { titleFromName } from '../src/routes/files'

test('a blank title is taken from the file name', () => {
  assert.equal(titleFromName('DBMS_unit_1.pdf'), 'DBMS unit 1')
  assert.equal(titleFromName('.pdf'), 'Untitled')
})
