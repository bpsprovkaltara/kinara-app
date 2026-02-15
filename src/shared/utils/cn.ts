/**
 * Utility: cn (className)
 *
 * Merges Tailwind CSS classes safely using clsx and tailwind-merge.
 */

import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
