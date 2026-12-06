import assert from 'node:assert/strict';
import test from 'node:test';
import { createInitialProgress } from '../src/data/gameData';
import { isGameSave, isHighScore } from '../src/data/saveValidation';
import type { GameSaveData, HighScoreEntry } from '../src/types/game';

function validSave(): GameSaveData {
  return {
    id: 'save-1',
    name: 'Test Adventure',
    savedAt: new Date().toISOString(),
    progress: createInitialProgress(),
    hp: 100,
    mana: 80,
    shield: 0,
    playerPosition: { x: 0, z: 2 },
    wave: 1,
    score: 0,
    kills: 0,
  };
}

test('save validator accepts valid saves and rejects malformed nested progress or unsafe wave values', () => {
  const save = validSave();
  assert.equal(isGameSave(save), true);

  assert.equal(isGameSave({ ...save, progress: { ...save.progress, bag: undefined } }), false);
  assert.equal(isGameSave({ ...save, progress: { ...save.progress, equipped: {} } }), false);
  assert.equal(isGameSave({ ...save, wave: Number.MAX_VALUE }), false);
  assert.equal(isGameSave({ ...save, playerPosition: { x: Number.NaN, z: 0 } }), false);
});

test('high score validator rejects invalid timestamps and negative counters', () => {
  const score: HighScoreEntry = {
    id: 'score-1',
    name: 'Silicon Princess',
    score: 100,
    wave: 2,
    kills: 5,
    achievedAt: new Date().toISOString(),
  };

  assert.equal(isHighScore(score), true);
  assert.equal(isHighScore({ ...score, achievedAt: 'not-a-date' }), false);
  assert.equal(isHighScore({ ...score, kills: -1 }), false);
});
