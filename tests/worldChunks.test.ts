import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { groundHeightAt } from '../src/engine/models';
import { WorldChunks } from '../src/engine/WorldChunks';

test('terrain remains continuous across landmark and causeway edges', () => {
  const boundaries: Array<[number, number, number, number]> = [
    [39.5 - 0.001, -18, 39.5 + 0.001, -18],
    [-41.5 - 0.001, -16, -41.5 + 0.001, -16],
    [0, 43 - 0.001, 0, 43 + 0.001],
    [13 - 0.001, -34, 13 + 0.001, -34],
    [16 - 0.001, 0, 16 + 0.001, 0],
    [3.6 - 0.001, 22, 3.6 + 0.001, 22],
    [0, 36 - 0.001, 0, 36 + 0.001],
  ];

  for (const [x1, z1, x2, z2] of boundaries) {
    const height1 = groundHeightAt(x1, z1);
    const height2 = groundHeightAt(x2, z2);
    assert.ok(Number.isFinite(height1) && Number.isFinite(height2));
    assert.ok(
      Math.abs(height1 - height2) < 0.01,
      `terrain jumps from ${height1} to ${height2} between (${x1}, ${z1}) and (${x2}, ${z2})`,
    );
  }
});

test('streamed chunks remain bounded across positive and negative boundaries and dispose cleanly', () => {
  const scene = new THREE.Scene();
  const chunks = new WorldChunks(scene, {
    desertColor: new THREE.Texture(),
    desertEmissive: new THREE.Texture(),
  });

  chunks.update(0, 0);
  assert.equal(scene.children.length, 25);
  const initialChunks = new Set(scene.children);

  chunks.update(63.999, 0);
  assert.equal(scene.children.length, 25);
  chunks.update(64, 0);
  assert.equal(scene.children.length, 25);
  assert.equal([...scene.children].filter((chunk) => initialChunks.has(chunk)).length, 20);

  chunks.update(-64, 0);
  assert.equal(scene.children.length, 25);
  chunks.update(1_000_000, -1_000_000);
  assert.equal(scene.children.length, 25);
  chunks.dispose();
  assert.equal(scene.children.length, 0);
  chunks.dispose();
  assert.equal(scene.children.length, 0);
});
