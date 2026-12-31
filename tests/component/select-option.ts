import { act, fireEvent, screen } from '@testing-library/react';

export async function selectOption(triggerName: string, optionName: string) {
  const trigger = screen.getByText(triggerName, { selector: '[data-slot="select-value"]' });
  await act(async () => {
    fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false, pointerType: 'mouse' });
  });
  const option = await screen.findByRole('option', { name: optionName });
  await act(async () => {
    fireEvent.click(option);
  });
}

/** Pilihan filter daftar berada di popover Filter milik ListToolbar. */
export function openFilter() {
  fireEvent.click(screen.getByRole('button', { name: /^Filter/ }));
}
