import { mock } from 'bun:test';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import type { ReactElement } from 'react';

export function renderPage(page: ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{page}</QueryClientProvider>);
}

class MockApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export function mockPageApi({
  apiGet,
  apiPost = unexpectedRequest,
  apiPatch = unexpectedRequest,
  apiDelete = unexpectedRequest,
}: {
  apiGet: (path: string, params?: Record<string, string>) => Promise<unknown>;
  apiPost?: (path: string, data: unknown) => Promise<unknown>;
  apiPatch?: (path: string, data: unknown) => Promise<unknown>;
  apiDelete?: (path: string) => Promise<unknown>;
}) {
  mock.module('@/shared/lib/api-client', () => ({
    ApiError: MockApiError,
    apiGet,
    apiPost,
    apiPatch,
    apiDelete,
  }));
}

async function unexpectedRequest(path: string): Promise<never> {
  throw new Error(`Permintaan tidak tersedia di tes: ${path}`);
}
