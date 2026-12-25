import test from 'node:test'
import assert from 'node:assert/strict'
import {
  verticalCDR,
  screenEye,
  needsOverread,
  getVisitNextStep,
  summarizeVisitFlags,
} from '../src/services/secondlookRules.js'

test('verticalCDR returns null when no optic disc is present', () => {
  const empty = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ]
  assert.equal(verticalCDR(empty, empty), null)
})

test('verticalCDR computes exact vertical cup-to-disc ratio inside disc mask', () => {
  // Disc spans rows 1..5 (height 5), Cup spans rows 2..4 (height 3) -> 3/5 = 0.6
  const disc = [
    [0, 0, 0],
    [0, 1, 0],
    [0, 1, 0],
    [0, 1, 0],
    [0, 1, 0],
    [0, 1, 0],
  ]
  const cup = [
    [0, 1, 0], // outside disc — must be ignored
    [0, 0, 0],
    [0, 1, 0],
    [0, 1, 0],
    [0, 1, 0],
    [0, 0, 0],
  ]
  assert.equal(verticalCDR(disc, cup), 0.6)
})

test('screenEye follows deterministic clinical referral rules', () => {
  assert.equal(screenEye('capture_error', null, 0.5, 1), 'RETAKE')
  assert.equal(screenEye('capture_error', null, 0.5, 2), 'HUMAN_REVIEW')
  assert.equal(screenEye('media_opacity', null, 0.5, 1), 'MEDIA_OPACITY_SUSPECT')
  assert.equal(screenEye('gradable', null, 0.5, 1), 'HUMAN_REVIEW')
  assert.equal(screenEye('gradable', 0.71, 0.5, 1), 'GLAUCOMA_SUSPECT')
  assert.equal(screenEye('gradable', 0.25, 0.5, 1), 'NO_REFERRAL')
})

test('needsOverread triggers if either eye is flagged or requires human review', () => {
  assert.equal(needsOverread('NO_REFERRAL', 'NO_REFERRAL'), false)
  assert.equal(needsOverread('RETAKE', 'NO_REFERRAL'), false)
  assert.equal(needsOverread('MEDIA_OPACITY_SUSPECT', 'GLAUCOMA_SUSPECT'), true)
  assert.equal(needsOverread('NO_REFERRAL', 'HUMAN_REVIEW'), true)
})

test('getVisitNextStep and summarizeVisitFlags format clear clinical guidance', () => {
  assert.equal(summarizeVisitFlags('GLAUCOMA_SUSPECT', 'MEDIA_OPACITY_SUSPECT'), 'Glaucoma, Media Opacity')
  assert.equal(getVisitNextStep('RETAKE', 'NO_REFERRAL').tone, 'warning')
  assert.equal(getVisitNextStep('GLAUCOMA_SUSPECT', 'NO_REFERRAL').tone, 'review')
  assert.equal(getVisitNextStep('NO_REFERRAL', 'NO_REFERRAL').tone, 'safe')
})
