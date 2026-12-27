import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import AssetUploader from '../AssetUploader';
import { localServerClient } from '../../lib/localServerClient';
import { getServerBase } from '../../lib/serverUrl';

vi.mock('../../lib/localServerClient', () => ({
  localServerClient: {
    uploadFile: vi.fn(),
  },
}));

describe('AssetUploader', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows asset previews from the resolved server base', () => {
    render(<AssetUploader onUploadSuccess={vi.fn()} currentUrl="/uploads/logo.png" />);
    expect(screen.getByAltText('Asset Preview')).toHaveAttribute(
      'src',
      `${getServerBase()}/uploads/logo.png`
    );
  });

  it('uploads through localServerClient.uploadFile', async () => {
    const onUploadSuccess = vi.fn();
    (localServerClient.uploadFile as any).mockResolvedValue({
      data: { url: '/uploads/new-logo.png' },
      error: null,
    });

    const { container } = render(<AssetUploader onUploadSuccess={onUploadSuccess} />);
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    const file = new File(['image-bytes'], 'logo.png', { type: 'image/png' });

    fireEvent.change(input, { target: { files: [file] } });

    await waitFor(() => {
      expect(localServerClient.uploadFile).toHaveBeenCalledWith(file);
    });
    expect(onUploadSuccess).toHaveBeenCalledWith('/uploads/new-logo.png');
  });

  it('shows an error when uploadFile returns an error', async () => {
    (localServerClient.uploadFile as any).mockResolvedValue({
      data: null,
      error: { code: 'SERVER', message: 'Upload failed', retryable: false },
    });

    const { container } = render(<AssetUploader onUploadSuccess={vi.fn()} />);
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    const file = new File(['image-bytes'], 'logo.png', { type: 'image/png' });

    fireEvent.change(input, { target: { files: [file] } });

    expect(await screen.findByText('Upload failed')).toBeInTheDocument();
  });
});
