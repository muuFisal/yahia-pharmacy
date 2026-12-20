import { describe, expect, it } from 'vitest';
import { slugify } from './slugify';

describe('slugify', () => {
  it('lowercases, turns spaces and underscores into dashes and strips other characters', () => {
    expect(slugify('Pain Relief_&Care!')).toBe('pain-relief-care');
  });

  it('collapses repeated dashes and trims them from both ends', () => {
    expect(slugify('  --Vitamins   --  C--  ')).toBe('vitamins-c');
  });

  it('folds accents and yields an empty string for Arabic-only text', () => {
    expect(slugify('Crème Brûlée')).toBe('creme-brulee');
    expect(slugify('مسكنات')).toBe('');
  });

  it('caps the result at 120 characters without a trailing dash', () => {
    const result = slugify(`${'a'.repeat(119)} bbb`);
    expect(result.length).toBeLessThanOrEqual(120);
    expect(result.endsWith('-')).toBe(false);
  });
});
