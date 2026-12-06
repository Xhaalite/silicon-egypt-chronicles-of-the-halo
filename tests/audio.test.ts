import assert from 'node:assert/strict';
import test from 'node:test';
import { SoundSynth } from '../src/engine/audio';

class FakeAudio {
  public static instances: FakeAudio[] = [];
  public loop = false;
  public muted = false;
  public volume = 1;
  public currentTime = 0;
  public paused = true;

  constructor(public readonly src: string) {
    FakeAudio.instances.push(this);
  }

  public play() {
    this.paused = false;
    return Promise.resolve();
  }

  public pause() {
    this.paused = true;
  }
}

test('music mute and volume settings apply before and during playback', () => {
  const audioDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'Audio');
  Object.defineProperty(globalThis, 'Audio', {
    configurable: true,
    writable: true,
    value: FakeAudio,
  });
  FakeAudio.instances = [];

  try {
    const sound = new SoundSynth();
    sound.setMusicEnabled(false);
    sound.setVolume(0.5);
    sound.playMusic();

    const music = FakeAudio.instances[0];
    assert.ok(music);
    assert.equal(music.muted, true);
    assert.equal(music.volume, 0.14);
    assert.equal(music.loop, true);

    sound.setMusicEnabled(true);
    assert.equal(music.muted, false);
    sound.setVolume(0);
    assert.equal(music.volume, 0);
    sound.setVolume(2);
    assert.equal(music.volume, 0.28);

    sound.stopMusic();
    assert.equal(music.paused, true);
    assert.equal(music.currentTime, 0);
  } finally {
    if (audioDescriptor) {
      Object.defineProperty(globalThis, 'Audio', audioDescriptor);
    } else {
      Reflect.deleteProperty(globalThis, 'Audio');
    }
  }
});
