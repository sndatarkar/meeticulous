import { describe, expect, test, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import CodeBoxes from '../pages/grow/badges/CodeBoxes';

const boxes = () => screen.getAllByRole('textbox');

describe('CodeBoxes (6-character letter+digit code)', () => {
  test('typing advances, lower case is upper-cased, the sixth char completes', () => {
    const done = vi.fn();
    render(<CodeBoxes onComplete={done} />);
    'k7mp4x'.split('').forEach((c, i) => fireEvent.change(boxes()[i], { target: { value: c } }));
    expect(boxes().map((b) => b.value).join('')).toBe('K7MP4X');
    expect(done).toHaveBeenCalledWith('K7MP4X');
  });

  test('look-alikes and symbols are ignored, not entered', () => {
    render(<CodeBoxes />);
    fireEvent.change(boxes()[0], { target: { value: 'O' } });
    fireEvent.change(boxes()[0], { target: { value: '1' } });
    fireEvent.change(boxes()[0], { target: { value: '-' } });
    expect(boxes()[0].value).toBe('');
  });

  test('paste fills all six from any box and strips spaces/dashes', () => {
    const done = vi.fn();
    render(<CodeBoxes onComplete={done} />);
    fireEvent.paste(boxes()[3], { clipboardData: { getData: () => 'k7 mp-4x' } });
    expect(done).toHaveBeenCalledWith('K7MP4X');
  });

  test('Backspace on an empty box clears the one before', () => {
    render(<CodeBoxes />);
    fireEvent.change(boxes()[0], { target: { value: 'a' } });
    fireEvent.keyDown(boxes()[1], { key: 'Backspace' });
    expect(boxes()[0].value).toBe('');
  });
});
