import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DIALOGUE_BLIP_MIN_GAP_MS,
  getDialogueBlipFreqHz,
  shouldPlayDialogueBlip,
} from './dialogueAudio.ts';

describe('dialogueAudio pure helpers', () => {
  it('plays blips for letters and digits while skipping spaces and punctuation', () => {
    assert.equal(shouldPlayDialogueBlip('O'), true);
    assert.equal(shouldPlayDialogueBlip('i'), true);
    assert.equal(shouldPlayDialogueBlip('9'), true);
    assert.equal(shouldPlayDialogueBlip('é'), true);

    assert.equal(shouldPlayDialogueBlip(''), false);
    assert.equal(shouldPlayDialogueBlip(' '), false);
    assert.equal(shouldPlayDialogueBlip('\n'), false);
    assert.equal(shouldPlayDialogueBlip('\t'), false);
    assert.equal(shouldPlayDialogueBlip('.'), false);
    assert.equal(shouldPlayDialogueBlip(','), false);
    assert.equal(shouldPlayDialogueBlip('!'), false);
    assert.equal(shouldPlayDialogueBlip('?'), false);
    assert.equal(shouldPlayDialogueBlip('…'), false);
    assert.equal(shouldPlayDialogueBlip('—'), false);
    assert.equal(shouldPlayDialogueBlip("'"), false);
  });

  it('produces gentle cartoon frequencies within a pleasant vocal range', () => {
    const sample = 'Oii Happy Birthday';
    for (let i = 0; i < sample.length; i += 1) {
      const hz = getDialogueBlipFreqHz(sample[i], i);
      assert.ok(hz >= 450 && hz <= 570, `freq ${hz} out of soft cartoon range`);
    }
    assert.ok(DIALOGUE_BLIP_MIN_GAP_MS >= 40);
  });
});
