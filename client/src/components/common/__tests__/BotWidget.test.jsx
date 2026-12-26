import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import BotWidget from '../BotWidget';
import { streamBot, sendBotFeedback, botEscalateRating, botEscalateHandoff } from '../../../services/api';

// The widget now streams over SSE via streamBot(payload, { onDelta, onDone }).
vi.mock('../../../services/api', () => ({
  streamBot: vi.fn(),
  sendBotFeedback: vi.fn().mockResolvedValue({ data: { ok: true } }),
  botEscalateSendOtp: vi.fn().mockResolvedValue({ data: { ok: true } }),
  botEscalateVerifyOtp: vi.fn().mockResolvedValue({ data: { ok: true, reference: 'CHAT-123456', escalationId: 'e-1' } }),
  botEscalateRating: vi.fn().mockResolvedValue({ data: { ok: true } }),
  botEscalateHandoff: vi.fn(),
}));

// Markdown renders <Link>, so the widget must sit inside a router.
const renderWidget = () => render(<BotWidget />, { wrapper: MemoryRouter });
const open = () => fireEvent.click(screen.getByRole('button', { name: /open tithi support/i }));
const ask = (text) => {
  fireEvent.change(screen.getByLabelText(/type your question/i), { target: { value: text } });
  fireEvent.click(screen.getByRole('button', { name: /^send$/i }));
};

beforeEach(() => { vi.clearAllMocks(); localStorage.clear(); });

describe('BotWidget', () => {
  it('renders the launcher button', () => {
    renderWidget();
    expect(screen.getByRole('button', { name: /open tithi support/i })).toBeInTheDocument();
  });

  it('shows the welcome screen with starter suggestions when opened', () => {
    renderWidget();
    open();
    expect(screen.getByText(/hey, i'm tithi/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /how do i book a service/i })).toBeInTheDocument();
  });

  it('sends the approved answer behind a button, and shows two buttons when a message has two meanings', async () => {
    streamBot.mockImplementation(async (_p, { onDone }) => onDone({
      answer: 'What would you like to cancel?', freeTalk: true, conversationId: 'c1', messageId: 'm1',
      pills: [{ label: 'A booking', action: { type: 'send', value: 'A booking', key: 'cancel_booking' } }, { label: 'My Pro plan', action: { type: 'send', value: 'My Pro plan', key: 'cancel_plan' } }],
    }));
    renderWidget();
    open();
    fireEvent.click(screen.getByRole('button', { name: /plans & pricing/i }));
    await waitFor(() => expect(streamBot).toHaveBeenCalledWith(expect.objectContaining({ question: 'Plans & pricing', key: 'plans' }), expect.anything()));
    fireEvent.click(await screen.findByRole('button', { name: 'My Pro plan' }));
    await waitFor(() => expect(streamBot).toHaveBeenLastCalledWith(expect.objectContaining({ question: 'My Pro plan', key: 'cancel_plan' }), expect.anything()));
  });

  it('takes 500 characters and says when few are left', () => {
    renderWidget();
    open();
    const box = screen.getByLabelText(/type your question/i);
    expect(box).toHaveAttribute('maxlength', '500');
    fireEvent.change(box, { target: { value: 'a'.repeat(480) } });
    expect(screen.getByText('20 characters left')).toBeInTheDocument();
  });

  it('streams a grounded answer and renders its cited source', async () => {
    streamBot.mockImplementation(async (_payload, { onDelta, onDone }) => {
      onDelta('Connect Google Calendar from your dashboard settings.');
      onDone({
        escalate: false,
        cited_sources: [{ source_file: 'docs/help/availability.md', heading: 'Google Calendar' }],
        conversationId: 'c1', messageId: 'm1',
      });
    });
    renderWidget();
    open();
    ask('How do I connect Google Calendar?');

    expect(await screen.findByText(/connect google calendar from your dashboard/i)).toBeInTheDocument();
    expect(screen.getByText('Google Calendar')).toBeInTheDocument(); // the source chip
    expect(streamBot).toHaveBeenCalledWith(
      expect.objectContaining({ question: 'How do I connect Google Calendar?', conversationId: null }),
      expect.any(Object),
    );
  });

  it('shows the checked answer when the reply ends, not what streamed', async () => {
    streamBot.mockImplementation(async (_payload, { onDelta, onDone }) => {
      onDelta('The Sources say yes.');
      onDone({ answer: 'Our help docs say yes.', escalate: false, cited_sources: [], conversationId: 'c1', messageId: 'm1' });
    });
    renderWidget();
    open();
    ask('Is it free?');
    expect(await screen.findByText('Our help docs say yes.')).toBeInTheDocument();
    expect(screen.queryByText(/The Sources/)).not.toBeInTheDocument();
    expect(screen.getByText(/still stuck/i)).toBeInTheDocument();
  });

  it('a chatty reply has no "Still stuck?" line under it', async () => {
    streamBot.mockImplementation(async (_payload, { onDelta, onDone }) => {
      onDelta('Too many dates!');
      onDone({ answer: 'Too many dates!', freeTalk: true, escalate: false, cited_sources: [], conversationId: 'c1', messageId: 'm1' });
    });
    renderWidget();
    open();
    ask('Tell me a joke');
    expect(await screen.findByText('Too many dates!')).toBeInTheDocument();
    expect(screen.queryByText(/still stuck/i)).not.toBeInTheDocument();
  });

  it('records thumbs feedback for an answered message', async () => {
    streamBot.mockImplementation(async (_p, { onDelta, onDone }) => {
      onDelta('Yes.');
      onDone({ escalate: false, cited_sources: [], conversationId: 'c1', messageId: 'm1' });
    });
    renderWidget();
    open();
    ask('Can I add a service?');
    await screen.findByText('Yes.');
    fireEvent.click(screen.getByRole('button', { name: /^helpful$/i }));
    await waitFor(() => expect(sendBotFeedback).toHaveBeenCalledWith({ messageId: 'm1', feedback: 'up' }));
  });

  it('asks an anonymous visitor how to be contacted when the reply escalates', async () => {
    streamBot.mockImplementation(async (_p, { onDelta, onDone }) => {
      onDelta("I'm getting this to a human on our support team.");
      onDone({ escalate: true, needsContact: true, escalateReason: 'sensitive', cited_sources: [], conversationId: 'c1', messageId: 'm2' });
    });
    renderWidget();
    open();
    ask('I need a refund');
    expect(await screen.findByText(/how would you like us to contact you/i)).toBeInTheDocument();
    // Choosing WhatsApp reveals the number field (reuses the OTP verify flow).
    fireEvent.click(screen.getByRole('button', { name: /continue with whatsapp/i }));
    expect(await screen.findByText(/your whatsapp number/i)).toBeInTheDocument();
  });

  it('shows a Support Request Sent confirmation with the reference for a logged-in user', async () => {
    streamBot.mockImplementation(async (_p, { onDelta, onDone }) => {
      onDelta("I'm getting this to a human on our support team.");
      onDone({ escalate: true, needsContact: false, reference: 'CHAT-8F92AB', cited_sources: [], conversationId: 'c1', messageId: 'm3' });
    });
    renderWidget();
    open();
    ask('Something only a human can fix');
    expect(await screen.findByText(/support request sent/i)).toBeInTheDocument();
    expect(screen.getByText('CHAT-8F92AB')).toBeInTheDocument();
  });

  // Audit A3/U4: a logged-in handoff now lands in Help chat — link there, no rating
  // at handoff (rating comes after resolve), no "we'll contact you on…".
  it('a handoff routed into Help chat links to it and asks for no rating', async () => {
    streamBot.mockImplementation(async (_p, { onDelta, onDone }) => {
      onDelta("I'm getting this to a person on our team.");
      onDone({ escalate: true, needsContact: false, reference: 'SUP-T9', escalationId: null, channel: 'chat', contact: null,
        chatUrl: 'https://meeticulous.test/dashboard/chat?thread=t9', cited_sources: [], conversationId: 'c1', messageId: 'm5' });
    });
    renderWidget();
    open();
    ask('Talk to a person please');
    expect(await screen.findByText(/the team will reply in your Help chat/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /open help chat/i })).toHaveAttribute('href', 'https://meeticulous.test/dashboard/chat?thread=t9');
    expect(screen.getByText('SUP-T9')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /rate 1 of 5/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/contact you/i)).not.toBeInTheDocument();
  });

  // Review fix: the manual link must route a logged-in user into Help chat too.
  const answerOnce = () => streamBot.mockImplementation(async (_p, { onDelta, onDone }) => {
    onDelta('Payouts settle in two days.');
    onDone({ escalate: false, cited_sources: [], conversationId: '11111111-2222-3333-4444-555555555555', messageId: 'm6' });
  });

  it('manual "talk to a person" while logged in lands in Help chat', async () => {
    answerOnce();
    botEscalateHandoff.mockResolvedValue({ data: { needsContact: false, reference: 'SUP-T7', channel: 'chat', chatUrl: 'https://x/dashboard/chat?thread=t7' } });
    renderWidget();
    open();
    ask('where is my payout');
    fireEvent.click(await screen.findByRole('button', { name: /talk to a person/i }));
    expect(await screen.findByText(/the team will reply in your Help chat/i)).toBeInTheDocument();
    expect(botEscalateHandoff).toHaveBeenCalledWith(expect.objectContaining({ question: 'where is my payout', conversationId: '11111111-2222-3333-4444-555555555555' }));
  });

  it('manual "talk to a person" while anonymous asks how to contact them', async () => {
    answerOnce();
    botEscalateHandoff.mockResolvedValue({ data: { needsContact: true } });
    renderWidget();
    open();
    ask('where is my payout');
    fireEvent.click(await screen.findByRole('button', { name: /talk to a person/i }));
    expect(await screen.findByRole('button', { name: /continue with whatsapp/i })).toBeInTheDocument();
  });

  it('collects a sticker rating after the handoff, then offers ticket tracking', async () => {
    streamBot.mockImplementation(async (_p, { onDelta, onDone }) => {
      onDelta('to a human.');
      onDone({ escalate: true, needsContact: false, reference: 'CHAT-8F92AB', escalationId: 'e-9', cited_sources: [], conversationId: 'c1', messageId: 'm4' });
    });
    renderWidget();
    open();
    ask('human please');
    // rating scale appears
    const rate5 = await screen.findByRole('button', { name: /on fire, 5 of 5/i });
    fireEvent.click(rate5);
    await waitFor(() => expect(botEscalateRating).toHaveBeenCalledWith({ escalationId: 'e-9', rating: 5 }));
    // then a reference/reply reassurance replaces the scale (no dead ticket link)
    expect(await screen.findByText(/our team will reply/i)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /track ticket status/i })).toBeNull();
  });
});
