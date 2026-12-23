import assert from 'node:assert/strict';
import test from 'node:test';

import { isCollegeDemo, isSyntheticDemo } from '../src/services/studentJourney.js';

test('isCollegeDemo activates only for explicit college-demo mode', () => {
  assert.equal(isCollegeDemo('college-demo'), true);
  assert.equal(isCollegeDemo('synthetic'), false);
  assert.equal(isCollegeDemo(undefined), false);
  assert.equal(isCollegeDemo(''), false);
  assert.equal(isSyntheticDemo('college-demo'), false);
});
