import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { collapse } from '../src/procgen/landscape/collapse.js';

describe('collapse', () => {
  const ab = { A: ['B'], B: ['A'] };

  it('odd cycle alternating A/B fails', () => {
    const r = collapse({ neighbors: [[1,2],[0,2],[0,1]], domains: [['A','B'],['A','B'],['A','B']], allowed: ab });
    assert.equal(r.ok, false);
    assert.equal(r.values, null);
  });

  it('even cycle alternating A/B succeeds', () => {
    const r = collapse({ neighbors: [[1,3],[0,2],[1,3],[0,2]], domains: [['A','B'],['A','B'],['A','B'],['A','B']], allowed: ab });
    assert.equal(r.ok, true);
    assert.notEqual(r.values[0], r.values[1]);
    assert.notEqual(r.values[1], r.values[2]);
    assert.notEqual(r.values[2], r.values[3]);
    assert.notEqual(r.values[3], r.values[0]);
    assert.deepEqual([...new Set(r.values)].sort(), ['A','B']);
  });

  it('pre-locked conflict fails', () => {
    const r = collapse({ neighbors: [[1],[0]], domains: [['A'],['A']], allowed: ab });
    assert.equal(r.ok, false);
    assert.equal(r.values, null);
  });

  it('one-way compat rejected', () => {
    const r = collapse({ neighbors: [[1],[0]], domains: [['A','X'],['B','Y']], allowed: { A:['B'], B:[] } });
    assert.equal(r.ok, false);
    assert.equal(r.values, null);
  });

  it('same seed yields same result', () => {
    const args = { neighbors: [[1],[0,2],[1]], domains: [['A','B'],['A','B'],['A','B']], allowed: ab, seed: 42 };
    assert.deepEqual(collapse(args), collapse(args));
  });

  it('input not mutated', () => {
    const n = [[1],[0,2],[1]], d = [['A','B'],['A','B'],['A','B']];
    const sn = JSON.stringify(n), sd = JSON.stringify(d);
    collapse({ neighbors: n, domains: d, allowed: ab });
    assert.equal(JSON.stringify(n), sn);
    assert.equal(JSON.stringify(d), sd);
  });

  it('pre-locked values not mutated', () => {
    const d = [['A'],['B','C']];
    const sd = JSON.stringify(d);
    collapse({ neighbors: [[1],[0]], domains: d, allowed: ab });
    assert.equal(JSON.stringify(d), sd);
  });

  it('empty domain fails', () => {
    const r = collapse({ neighbors: [[1],[0]], domains: [['A'],[]], allowed: ab });
    assert.equal(r.ok, false);
    assert.equal(r.values, null);
  });

  it('pre-locked compatible succeeds', () => {
    const r = collapse({ neighbors: [[1],[0]], domains: [['A'],['B']], allowed: ab });
    assert.equal(r.ok, true);
    assert.deepEqual([...r.values].sort(), ['A','B']);
  });
});