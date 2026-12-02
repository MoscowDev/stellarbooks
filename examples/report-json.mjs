import assert from 'node:assert/strict';
import { toJson } from '../packages/reports/dist/index.js';

const units = 9007199254740993n;
const json = toJson({ units });
const report = JSON.parse(json);
assert.equal(typeof report.units, 'string');
assert.equal(BigInt(report.units), units);
console.log(json);
