import { newId } from './journal';

export interface ThreadMessage {
  id: string;
  text: string;
  createdAt: number;
}

export interface ParagraphThread {
  id: string;
  quote: string;
  createdAt: number;
  resolved: boolean;
  messages: ThreadMessage[];
}

export interface ThreadParagraph {
  id: string;
  text: string;
  threads: ParagraphThread[];
}

export interface ThreadNoteDocument {
  title: string;
  paragraphs: ThreadParagraph[];
  createdAt: number;
  updatedAt: number;
}

export function updateThreadNote(
  note: ThreadNoteDocument,
  change: (current: ThreadNoteDocument) => ThreadNoteDocument
): ThreadNoteDocument {
  return { ...change(note), updatedAt: Date.now() };
}

export function createParagraphThread(quote: string, text: string): ParagraphThread {
  const now = Date.now();
  return {
    id: newId(),
    quote,
    createdAt: now,
    resolved: false,
    messages: [{ id: newId(), text, createdAt: now }],
  };
}

export function newThreadMessage(text: string) {
  return { id: newId(), text, createdAt: Date.now() };
}

export function newThreadNote(): ThreadNoteDocument {
  const now = Date.now();
  return {
    title: 'Untitled note',
    paragraphs: [{ id: newId(), text: '', threads: [] }],
    createdAt: now,
    updatedAt: now,
  };
}
