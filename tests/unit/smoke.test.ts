// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { isEditableTarget } from '../../src/lib/keyboard';

describe('project smoke test', () => {
  it('runs the test environment', () => {
    expect('life-app').toContain('life');
  });

  it('does not trigger global shortcuts from editable fields', () => {
    const input = document.createElement('input');
    const button = document.createElement('button');
    expect(isEditableTarget(input)).toBe(true);
    expect(isEditableTarget(button)).toBe(false);
  });
});
