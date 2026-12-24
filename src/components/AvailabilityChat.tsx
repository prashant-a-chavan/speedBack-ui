import React, { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogContent,
  DialogTitle,
  Fab,
  IconButton,
  TextField,
  Typography,
} from '@mui/material';
import ChatBubbleOutlineIcon from '@mui/icons-material/ChatBubbleOutline';
import CloseIcon from '@mui/icons-material/Close';
import { askAvailabilityAgent } from '../services/availabilityAgentService';

interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
}

const errorMessage = (error: unknown): string => {
  if (axios.isAxiosError<{ error?: string }>(error)) {
    if (error.response?.status === 503) {
      return 'The availability assistant is not enabled. Please contact your administrator.';
    }
    if (error.response?.status === 401) {
      return 'Your session has expired. Please sign in again.';
    }
    if (typeof error.response?.data?.error === 'string') {
      return error.response.data.error;
    }
    return 'Could not reach the availability assistant. Please try again.';
  }
  return 'The availability assistant could not respond. Please try again.';
};

export const AvailabilityChat: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const request = useRef<AbortController | null>(null);
  const transcript = useRef<HTMLDivElement | null>(null);

  useEffect(() => () => request.current?.abort(), []);

  useEffect(() => {
    if (transcript.current) {
      transcript.current.scrollTop = transcript.current.scrollHeight;
    }
  }, [messages, pending, open]);

  const sendMessage = async () => {
    const message = draft.trim();
    if (!message || message.length > 1000 || request.current) {
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    setPending(true);
    setError('');
    setDraft('');
    setMessages((previous) => [...previous, { role: 'user', text: message }]);
    try {
      const reply = await askAvailabilityAgent(message, controller.signal);
      if (!controller.signal.aborted) {
        setMessages((previous) => [...previous, { role: 'assistant', text: reply }]);
      }
    } catch (failure) {
      if (!controller.signal.aborted) {
        setError(errorMessage(failure));
        setDraft(message);
      }
    } finally {
      if (!controller.signal.aborted) {
        request.current = null;
        setPending(false);
      }
    }
  };

  return (
    <>
      <Fab
        variant="extended"
        color="primary"
        onClick={() => setOpen(true)}
        aria-label="Open availability assistant"
        sx={{ position: 'fixed', bottom: 24, right: 24 }}
      >
        <ChatBubbleOutlineIcon sx={{ mr: 1 }} />
        Find free slots
      </Fab>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        maxWidth="sm"
        fullWidth
        aria-labelledby="availability-chat-title"
      >
        <DialogTitle
          id="availability-chat-title"
          sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
        >
          Availability assistant
          <IconButton aria-label="Close availability assistant" onClick={() => setOpen(false)}>
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" mb={2}>
            Ask for common free slots using your teammate&apos;s exact displayed name, for example:
            &quot;Find all common free slots for me and Riju.&quot; Include the name in every
            question. I can find slots, but cannot book them.
          </Typography>
          <Box
            ref={transcript}
            role="log"
            aria-label="Availability conversation"
            aria-live="polite"
            aria-busy={pending}
            sx={{ height: 'min(40vh, 360px)', overflowY: 'auto', mb: 2 }}
          >
            {messages.map((message, index) => (
              <Box
                key={index}
                sx={{
                  p: 1.5,
                  mb: 1,
                  borderRadius: 2,
                  bgcolor: message.role === 'user' ? 'action.selected' : 'action.hover',
                }}
              >
                <Typography variant="caption" fontWeight={600}>
                  {message.role === 'user' ? 'You' : 'Assistant'}
                </Typography>
                <Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                  {message.text}
                </Typography>
              </Box>
            ))}
          </Box>
          {pending && (
            <Box role="status" display="flex" alignItems="center" gap={1} mb={2}>
              <CircularProgress size={18} />
              <Typography variant="body2">Checking availability...</Typography>
            </Box>
          )}
          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}
          <Box
            component="form"
            onSubmit={(event: React.FormEvent) => {
              event.preventDefault();
              void sendMessage();
            }}
          >
            <TextField
              label="Ask about free slots"
              autoFocus
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              disabled={pending}
              fullWidth
              multiline
              minRows={2}
              maxRows={4}
              inputProps={{ maxLength: 1000 }}
              helperText={`${draft.length}/1000 characters. Enter to send; Shift+Enter for a new line.`}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                  event.preventDefault();
                  void sendMessage();
                }
              }}
            />
            <Box display="flex" justifyContent="space-between" alignItems="center" mt={1}>
              <Typography variant="caption" color="text.secondary">
                Availability is not a reservation.
              </Typography>
              <Button
                type="submit"
                variant="contained"
                disabled={pending || !draft.trim() || draft.trim().length > 1000}
              >
                Send
              </Button>
            </Box>
          </Box>
        </DialogContent>
      </Dialog>
    </>
  );
};
