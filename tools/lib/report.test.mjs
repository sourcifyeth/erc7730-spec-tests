import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSummary, caseApplies, claims, comparable, compareVersions, levelOf, resultEntry, versionChain } from './report.mjs';

const versions = {
  '2.0.0': {},
  '2.1.0': { addsOver: '2.0.0' },
  '2.2.0': { addsOver: '2.1.0' },
  next: {},
};

test('compareVersions orders numbers and puts other names last', () => {
  assert.ok(compareVersions('2.0.0', '2.1.0') < 0);
  assert.ok(compareVersions('2.10.0', '2.9.0') > 0);
  assert.equal(compareVersions('2.1.0', '2.1.0'), 0);
  assert.ok(compareVersions('2.1.0', 'next') < 0);
  assert.ok(compareVersions('next', '9.0.0') > 0);
});

test('versionChain follows addsOver', () => {
  assert.deepEqual(versionChain(versions, '2.2.0'), ['2.2.0', '2.1.0', '2.0.0']);
  assert.deepEqual(versionChain(versions, '2.0.0'), ['2.0.0']);
  assert.deepEqual(versionChain(versions, 'next'), ['next']);
  assert.deepEqual(versionChain({ a: { addsOver: 'b' }, b: { addsOver: 'a' } }, 'a'), ['a', 'b']);
});

test('caseApplies includes older folders and stops at until', () => {
  assert.equal(caseApplies(versions, '2.1.0', '2.0.0'), true);
  assert.equal(caseApplies(versions, '2.0.0', '2.1.0'), false);
  assert.equal(caseApplies(versions, '2.0.0', '2.0.0', '2.1.0'), true);
  assert.equal(caseApplies(versions, '2.1.0', '2.0.0', '2.1.0'), false);
  assert.equal(caseApplies(versions, '2.2.0', '2.0.0', '2.1.0'), false);
  assert.equal(caseApplies(versions, 'next', '2.0.0'), false);
});

test('levelOf and claims', () => {
  assert.equal(levelOf('optional'), 'optional');
  assert.equal(levelOf('formats'), 'required');
  assert.equal(claims(null, '2.1.0'), true);
  assert.equal(claims(['2.0.0'], '2.1.0'), false);
  assert.equal(claims(['2.0.0'], '2.0.0'), true);
});

test('resultEntry changes a missing entry and an unknown status to an error', () => {
  assert.equal(resultEntry(undefined).status, 'error');
  assert.deepEqual(resultEntry({ status: 'passed' }), { status: 'error', message: 'runner wrote the unknown status "passed"' });
  assert.deepEqual(resultEntry({ status: 'pass', rendered: { intent: 'A' } }), { status: 'pass', rendered: { intent: 'A' } });
});

const file = (specVersion, group, cases) => ({
  specVersion,
  level: levelOf(group),
  cases: cases.map(([status, until]) => ({ until, results: { a: { status }, b: { status: 'pass' } } })),
});

test('buildSummary counts a version with its older folders, required and optional apart', () => {
  const files = [
    file('2.0.0', 'formats', [['pass'], ['fail'], ['pass', '2.1.0']]),
    file('2.0.0', 'optional', [['skipped']]),
    file('2.1.0', 'formats', [['pass'], ['error']]),
  ];
  const summary = buildSummary(versions, [{ id: 'a', specVersions: ['2.0.0'] }, { id: 'b', specVersions: null }], files);
  assert.deepEqual(summary.a['2.0.0'], {
    claimed: true, pass: 2, fail: 1, error: 0, skipped: 0, total: 3,
    optional: { pass: 0, fail: 0, error: 0, skipped: 1, total: 1 },
  });
  assert.deepEqual(summary.a['2.1.0'], {
    claimed: false, pass: 2, fail: 1, error: 1, skipped: 0, total: 4,
    optional: { pass: 0, fail: 0, error: 0, skipped: 1, total: 1 },
  });
  assert.equal(summary.b['2.1.0'].pass, 4);
  assert.equal(summary.b['2.1.0'].claimed, true);
  // No folder for these versions.
  assert.equal(summary.a['2.2.0'], undefined);
  assert.equal(summary.a.next, undefined);
});

test('comparable ignores the time, the run and the durations', () => {
  const a = { generatedAt: 'x', run: { id: 1 }, files: [{ cases: [{ results: { a: { status: 'pass', durationMs: 3 } } }] }] };
  const b = { generatedAt: 'y', run: { id: 2 }, files: [{ cases: [{ results: { a: { status: 'pass', durationMs: 9 } } }] }] };
  assert.equal(comparable(a), comparable(b));
  b.files[0].cases[0].results.a.status = 'fail';
  assert.notEqual(comparable(a), comparable(b));
});
