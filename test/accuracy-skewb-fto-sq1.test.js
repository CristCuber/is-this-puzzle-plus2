import test from 'node:test';
import { checkAccuracy } from './photo.js';

for (const id of ['skewb', 'fto', 'sq1']) test(`NFR-001 on drawn photos: ${id}`, () => checkAccuracy(id));
