import { describe, expect, it } from 'bun:test';
import { render, screen } from '@testing-library/react';
import { KinaraWordmark } from '@/presentation/components/shared/kinara-wordmark';

describe('KinaraWordmark', () => {
  it('terbaca sebagai "Kinara" karena hurufnya kurva, bukan teks', () => {
    render(<a href="#awal"><KinaraWordmark className="h-7" /></a>);
    expect(screen.getByRole('link', { name: 'Kinara' })).toBeTruthy();
    expect(screen.getByRole('img', { name: 'Kinara' }).getAttribute('class')).toContain('h-7');
  });
});
