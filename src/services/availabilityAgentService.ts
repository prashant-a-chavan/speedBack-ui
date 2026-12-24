import apiClient from '../api/apiClient';

interface AgentChatResponse {
  reply: string;
}

export const askAvailabilityAgent = async (
  message: string,
  signal: AbortSignal
): Promise<string> => {
  const { data } = await apiClient.post<AgentChatResponse>(
    '/agent/chat',
    { message },
    { signal, timeout: 90000 }
  );
  if (typeof data?.reply !== 'string' || !data.reply.trim()) {
    throw new Error('The availability assistant returned no reply. Please try again.');
  }
  return data.reply;
};
