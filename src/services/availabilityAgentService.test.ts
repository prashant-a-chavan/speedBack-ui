import { beforeEach, expect, test } from '@jest/globals';
import apiClient from '../api/apiClient';
import { askAvailabilityAgent } from './availabilityAgentService';

jest.mock('../api/apiClient', () => ({ __esModule: true, default: { post: jest.fn() } }));
const mockPost = jest.mocked(apiClient.post);

beforeEach(() => {
  jest.clearAllMocks();
});

test('uses the authenticated API client with only the message and cancellation signal', async () => {
  mockPost.mockResolvedValue({ data: { reply: 'Slot 3 is free.' } });
  const signal = new AbortController().signal;
  await expect(askAvailabilityAgent('Find slots with Riju.', signal)).resolves.toBe(
    'Slot 3 is free.'
  );
  expect(mockPost).toHaveBeenCalledWith(
    '/agent/chat',
    { message: 'Find slots with Riju.' },
    { signal, timeout: 90000 }
  );
});

test('rejects an empty or malformed reply instead of displaying success', async () => {
  for (const data of [{ reply: '' }, { reply: '   ' }, {}, { reply: 123 }, null]) {
    mockPost.mockResolvedValueOnce({ data });
    await expect(
      askAvailabilityAgent('Find slots with Riju.', new AbortController().signal)
    ).rejects.toThrow('returned no reply');
  }
});
