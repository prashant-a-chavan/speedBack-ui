import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, jest, test } from '@jest/globals';
import '@testing-library/jest-dom';
import { AvailabilityChat } from './AvailabilityChat';
import { askAvailabilityAgent } from '../services/availabilityAgentService';

jest.mock('../services/availabilityAgentService');
const mockAsk = jest.mocked(askAvailabilityAgent);
const question = 'Find all common free slots for me and Riju.';

beforeEach(() => {
  jest.clearAllMocks();
});

const openChat = async () => {
  fireEvent.click(screen.getByRole('button', { name: 'Open availability assistant' }));
};

test('sends the current question and renders plain text replies, preserving chat on close', async () => {
  mockAsk.mockResolvedValue('Slot 1\nSlot 3\n<script>alert("test")</script>');
  render(<AvailabilityChat />);
  await openChat();
  fireEvent.change(screen.getByLabelText('Ask about free slots'), { target: { value: question } });
  fireEvent.click(screen.getByRole('button', { name: 'Send' }));

  expect(await screen.findByText(/Slot 1/)).toHaveTextContent('<script>alert("test")</script>');
  expect(mockAsk).toHaveBeenCalledWith(question, expect.any(AbortSignal));
  expect(screen.getByLabelText('Ask about free slots')).toHaveValue('');

  fireEvent.click(screen.getByRole('button', { name: 'Close availability assistant' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  await openChat();
  expect(screen.getByText(question)).toBeInTheDocument();
  expect(screen.getByText(/Slot 1/)).toBeInTheDocument();
});

test('blocks empty questions and duplicate requests while checking availability', async () => {
  mockAsk.mockImplementation(() => new Promise(() => {}));
  const { unmount } = render(<AvailabilityChat />);
  await openChat();
  expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled();
  fireEvent.change(screen.getByLabelText('Ask about free slots'), { target: { value: question } });
  fireEvent.keyDown(screen.getByLabelText('Ask about free slots'), { key: 'Enter' });

  expect(screen.getByRole('status')).toHaveTextContent('Checking availability');
  expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled();
  fireEvent.keyDown(screen.getByLabelText('Ask about free slots'), { key: 'Enter' });
  expect(mockAsk).toHaveBeenCalledTimes(1);
  const signal = mockAsk.mock.calls[0][1];
  unmount();
  expect(signal.aborted).toBe(true);
});

test('shows disabled-agent errors and restores the question for retry', async () => {
  mockAsk.mockRejectedValue({
    isAxiosError: true,
    response: { status: 503, data: { error: 'The availability agent is not enabled.' } },
  });
  render(<AvailabilityChat />);
  await openChat();
  fireEvent.change(screen.getByLabelText('Ask about free slots'), { target: { value: question } });
  fireEvent.click(screen.getByRole('button', { name: 'Send' }));

  expect(await screen.findByRole('alert')).toHaveTextContent('not enabled');
  expect(screen.getByLabelText('Ask about free slots')).toHaveValue(question);
  expect(screen.getByRole('button', { name: 'Send' })).toBeEnabled();
});

test('displays tool validation and network errors without losing the question', async () => {
  mockAsk.mockRejectedValueOnce({
    isAxiosError: true,
    response: { status: 404, data: { error: 'No teammate has that exact displayed name.' } },
  });
  mockAsk.mockRejectedValueOnce({ isAxiosError: true });
  render(<AvailabilityChat />);
  await openChat();
  fireEvent.change(screen.getByLabelText('Ask about free slots'), { target: { value: question } });
  fireEvent.click(screen.getByRole('button', { name: 'Send' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('exact displayed name');
  fireEvent.click(screen.getByRole('button', { name: 'Send' }));
  await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Could not reach'));
  expect(screen.getByLabelText('Ask about free slots')).toHaveValue(question);
});
