import test from 'node:test';
import { checkAccuracy } from './photo.js';

for (const id of ['555', '666', '777']) test(`NFR-001 on drawn photos: ${id}`, () => checkAccuracy(id));
