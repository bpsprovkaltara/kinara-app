import { describe, expect, it } from 'bun:test';
import { render, screen } from '@testing-library/react';
import { StatusBadge } from '@/presentation/components/shared/status-badge';

describe('StatusBadge', () => {
  it('memetakan kode status ke label Indonesia', () => {
    render(<StatusBadge status="IN_PROGRESS" />);
    expect(screen.getByText('In Progress')).toBeTruthy();
  });

  it('status tak dikenal tampil apa adanya dengan nada netral', () => {
    render(<StatusBadge status="ENTAH" className="extra" />);
    const badge = screen.getByText('ENTAH');
    expect(badge.className).toContain('border-border-strong');
    expect(badge.className).toContain('extra');
  });
});
