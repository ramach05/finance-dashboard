import { describe, expect, it, vi, beforeEach } from 'vitest';
import { ApiClient } from './api-client';
import { ApiError } from './api-error';
import type { AuthTokens } from '@fd/domain-models';

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

const tokens: AuthTokens = {
  accessToken: 'access-1',
  refreshToken: 'refresh-1',
  expiresIn: 900,
  user: { id: 'u1', email: 'a@b.c', name: 'Ann', role: 'FINANCE' },
};

describe('ApiClient', () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    localStorage.clear();
  });

  it('stores tokens after login and sends bearer on next request', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(200, tokens));
    const api = new ApiClient('/api');
    await api.login('a@b.c', 'pass');

    fetchMock.mockResolvedValueOnce(jsonResponse(200, []));
    await api.getAccounts();

    const second = fetchMock.mock.calls[1]?.[0] as string;
    const headers = (fetchMock.mock.calls[1]?.[1] as RequestInit).headers as Record<string, string>;
    expect(second).toContain('/api/accounts');
    expect(headers['Authorization']).toBe('Bearer access-1');
  });

  it('maps non-2xx to ApiError with server message', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(401, { message: 'Неверный email или пароль' }));
    const api = new ApiClient('/api');
    await expect(api.login('a@b.c', 'bad')).rejects.toMatchObject({ status: 401, message: 'Неверный email или пароль' });
  });

  it('on 401 refreshes once and replays the original request', async () => {
    localStorage.setItem('fd.access', 'old-access');
    localStorage.setItem('fd.refresh', 'old-refresh');
    const api = new ApiClient('/api');

    fetchMock
      .mockResolvedValueOnce(jsonResponse(401, { message: 'expired' }))
      .mockResolvedValueOnce(jsonResponse(200, { ...tokens, accessToken: 'access-2', refreshToken: 'refresh-2' }))
      .mockResolvedValueOnce(jsonResponse(200, { balanceMinor: 0, byCurrency: [], monthIncomeMinor: 0, monthExpenseMinor: 0, monthDeltaMinor: 0, categories: [] }));

    const overview = await api.getOverview();
    expect(overview).toMatchObject({ balanceMinor: 0 });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    const replayHeaders = (fetchMock.mock.calls[2]?.[1] as RequestInit).headers as Record<string, string>;
    expect(replayHeaders['Authorization']).toBe('Bearer access-2');
  });

  it('single-flights concurrent refreshes', async () => {
    localStorage.setItem('fd.access', 'old-access');
    localStorage.setItem('fd.refresh', 'old-refresh');
    const api = new ApiClient('/api');

    let refreshCalls = 0;
    fetchMock.mockImplementation(async (url: string) => {
      if (url.includes('/auth/refresh')) {
        refreshCalls += 1;
        await new Promise((r) => setTimeout(r, 10));
        return jsonResponse(200, { ...tokens, accessToken: 'access-2' });
      }
      return jsonResponse(401, { message: 'expired' });
    });

    await Promise.all([api.getAccounts().catch(() => null), api.getGoals().catch(() => null)]);
    expect(refreshCalls).toBe(1);
  });

  it('clears session when refresh fails', async () => {
    localStorage.setItem('fd.access', 'old-access');
    localStorage.setItem('fd.refresh', 'old-refresh');
    const api = new ApiClient('/api');
    fetchMock
      .mockResolvedValueOnce(jsonResponse(401, { message: 'expired' }))
      .mockResolvedValueOnce(jsonResponse(401, { message: 'rotated' }));

    await expect(api.getAccounts()).rejects.toBeInstanceOf(ApiError);
    expect(localStorage.getItem('fd.refresh')).toBeNull();
    expect(localStorage.getItem('fd.access')).toBeNull();
  });

  it('builds query strings and skips empty params', async () => {
    const api = new ApiClient('/api');
    fetchMock.mockResolvedValueOnce(jsonResponse(200, { items: [], meta: { page: 1, pageSize: 20, total: 0, totalPages: 1 } }));
    await api.getTransactions({ page: 2, size: 20, search: '' });
    const url = fetchMock.mock.calls[0]?.[0] as string;
    expect(url).toContain('page=2');
    expect(url).not.toContain('search=');
  });
});
