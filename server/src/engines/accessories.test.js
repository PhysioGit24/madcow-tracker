import { test } from 'node:test'
import assert from 'node:assert/strict'
import { accessoryTarget, isTargetEditable, shapeAccessory } from './accessories.js'

// --- isTargetEditable ---

test('isTargetEditable: only bodyweight movements expose an editable target', () => {
  assert.equal(isTargetEditable('BW_Reps'), true)
  assert.equal(isTargetEditable('BW_Time'), true)
  assert.equal(isTargetEditable('Weighted_Reps'), false)
  assert.equal(isTargetEditable('Weighted_Distance'), false)
})

// --- accessoryTarget ---

test('accessoryTarget: renders "sets × target" for any target token', () => {
  assert.equal(accessoryTarget({ sets: 3, target: '8' }), '3 × 8')
  assert.equal(accessoryTarget({ sets: 3, target: 'Max' }), '3 × Max')
  assert.equal(accessoryTarget({ sets: 3, target: '60s' }), '3 × 60s')
  assert.equal(accessoryTarget({ sets: 3, target: '30m' }), '3 × 30m')
})

// --- shapeAccessory ---

test('shapeAccessory: maps a DB row to the API shape with editability flag', () => {
  const row = {
    id: 7,
    day_type: 'C',
    name: 'Plank',
    tracking_type: 'BW_Time',
    sets: 3,
    target: '60s',
    weight: 0,
    sort_order: 3,
  }
  assert.deepEqual(shapeAccessory(row), {
    id: 7,
    dayType: 'C',
    name: 'Plank',
    trackingType: 'BW_Time',
    sets: 3,
    target: '60s',
    weight: 0,
    editableTarget: true,
    display: '3 × 60s',
  })
})

test('shapeAccessory: a weighted movement is not target-editable', () => {
  const row = {
    id: 1,
    day_type: 'A',
    name: 'Weighted Dips',
    tracking_type: 'Weighted_Reps',
    sets: 3,
    target: '8',
    weight: 20,
    sort_order: 1,
  }
  const shaped = shapeAccessory(row)
  assert.equal(shaped.editableTarget, false)
  assert.equal(shaped.weight, 20)
  assert.equal(shaped.display, '3 × 8')
})
