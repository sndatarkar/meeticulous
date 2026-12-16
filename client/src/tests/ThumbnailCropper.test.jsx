import { fireEvent, render, screen, act } from '@testing-library/react';
import { vi, test, expect, afterEach } from 'vitest';
import ThumbnailCropper from '../components/common/ThumbnailCropper';
import toast from 'react-hot-toast';

vi.mock('../services/api', () => ({ uploadImage: vi.fn() }));
vi.mock('react-hot-toast', () => ({ default: { error: vi.fn() } }));
vi.mock('../components/dashboard/ui', () => ({ Button: 'button' }));
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

test.each(['services', 'products'])('drop opens cropper for %s', folder => {
  const value = folder === 'services' ? '/existing.jpg' : '';
  let image;
  vi.stubGlobal('Image', class { constructor() { image = this; this.naturalWidth = 800; this.naturalHeight = 600; } });
  vi.stubGlobal('URL', { createObjectURL: vi.fn(() => 'blob:test'), revokeObjectURL: vi.fn() });
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ clearRect: vi.fn(), drawImage: vi.fn() });
  render(<ThumbnailCropper folder={folder} value={value} />);
  const target = screen.getByText(value ? 'Change thumbnail' : 'Click or drag and drop a thumbnail');
  const dataTransfer = { files: [new File(['abc'], 'pic.png', { type: 'image/png' })] };
  expect(fireEvent.dragOver(target, { dataTransfer })).toBe(false);
  expect(fireEvent.drop(screen.getByText('Drop image here'), { dataTransfer })).toBe(false);
  act(() => image.onload());
  expect(screen.getByText('Save Thumbnail')).toBeTruthy();
  expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:test');
});

test('invalid drops leave the thumbnail picker available', () => {
  render(<ThumbnailCropper />);
  const target = screen.getByText('Click or drag and drop a thumbnail');
  fireEvent.drop(target, { dataTransfer: { files: [new File(['abc'], 'doc.pdf', { type: 'application/pdf' })] } });
  expect(toast.error).toHaveBeenCalledWith('Only JPG, PNG, WEBP allowed');
  expect(screen.getByText('Choose file')).toBeTruthy();
});
