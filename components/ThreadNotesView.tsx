'use client';

import { useMemo, useRef, useState } from 'react';
import SiteNav from '@/components/SiteNav';
import { DOC_STATUS_LABEL, useDocs } from '@/lib/use-docs';
import { newId } from '@/lib/journal';
import {
  createParagraphThread,
  newThreadMessage,
  newThreadNote,
  type ThreadNoteDocument,
  type ThreadParagraph,
  updateThreadNote,
} from '@/lib/thread-notes';

function relativeDate(timestamp: number) {
  return new Date(timestamp).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

function threadCount(note: ThreadNoteDocument) {
  return note.paragraphs.reduce((sum, paragraph) => sum + paragraph.threads.filter((thread) => !thread.resolved).length, 0);
}

export default function ThreadNotesView({ signedIn }: { signedIn: boolean }) {
  const { docs, setDoc, status } = useDocs<ThreadNoteDocument>('thread-note', signedIn);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [threadDraft, setThreadDraft] = useState('');
  const [replyDraft, setReplyDraft] = useState('');
  const [newThread, setNewThread] = useState<{ paragraphId: string; quote: string } | null>(null);
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [showResolved, setShowResolved] = useState(false);
  const paragraphInputs = useRef(new Map<string, HTMLTextAreaElement>());

  const notes = useMemo(() => {
    const query = search.trim().toLowerCase();
    return Object.entries(docs)
      .filter(([, note]) => !query || `${note.title} ${note.paragraphs.map((p) => p.text).join(' ')}`.toLowerCase().includes(query))
      .sort(([, a], [, b]) => b.updatedAt - a.updatedAt);
  }, [docs, search]);
  const currentId = selectedId && docs[selectedId] ? selectedId : notes[0]?.[0] ?? null;
  const note = currentId ? docs[currentId] : null;
  const threadEntries = note?.paragraphs.flatMap((paragraph, paragraphIndex) =>
    paragraph.threads.map((thread) => ({ paragraphId: paragraph.id, paragraphIndex, thread }))
  ) ?? [];
  const activeThreadEntry = threadEntries.find((entry) => entry.thread.id === activeThreadId);
  const visibleThreadEntries = threadEntries.filter((entry) => entry.thread.resolved === showResolved);

  const createNote = () => {
    const id = newId();
    setDoc(id, newThreadNote());
    setSelectedId(id);
    setSearch('');
    setNewThread(null);
    setActiveThreadId(null);
  };

  const updateNote = (change: (current: ThreadNoteDocument) => ThreadNoteDocument) => {
    if (!currentId) return;
    const current = docs[currentId];
    if (!current) return;
    setDoc(currentId, updateThreadNote(current, change));
  };

  const updateParagraph = (paragraphId: string, change: (paragraph: ThreadParagraph) => ThreadParagraph) => {
    updateNote((current) => ({
      ...current,
      paragraphs: current.paragraphs.map((paragraph) => paragraph.id === paragraphId ? change(paragraph) : paragraph),
    }));
  };

  const startThread = (paragraphId: string) => {
    const textarea = paragraphInputs.current.get(paragraphId);
    const paragraph = note?.paragraphs.find((item) => item.id === paragraphId);
    if (!paragraph) return;
    const selection = textarea?.value.slice(textarea.selectionStart, textarea.selectionEnd).trim() ?? '';
    const quote = selection || paragraph.text.trim();
    if (!quote) return;
    setNewThread({ paragraphId, quote });
    setThreadDraft('');
    setReplyingTo(null);
    setActiveThreadId(null);
  };

  const postThread = () => {
    const text = threadDraft.trim();
    if (!text || !newThread) return;
    const thread = createParagraphThread(newThread.quote, text);
    updateParagraph(newThread.paragraphId, (paragraph) => ({ ...paragraph, threads: [...paragraph.threads, thread] }));
    setNewThread(null);
    setThreadDraft('');
    setActiveThreadId(thread.id);
  };

  const postReply = (paragraphId: string, threadId: string) => {
    const text = replyDraft.trim();
    if (!text) return;
    updateParagraph(paragraphId, (paragraph) => ({
      ...paragraph,
      threads: paragraph.threads.map((thread) => thread.id === threadId
        ? { ...thread, messages: [...thread.messages, newThreadMessage(text)] }
        : thread),
    }));
    setReplyingTo(null);
    setReplyDraft('');
  };

  const toggleResolved = (paragraphId: string, threadId: string) => {
    updateParagraph(paragraphId, (paragraph) => ({
      ...paragraph,
      threads: paragraph.threads.map((thread) => thread.id === threadId ? { ...thread, resolved: !thread.resolved } : thread),
    }));
  };

  return (
    <main className="tn-page">
      <style>{CSS}</style>
      <div className="tn-shell">
        <SiteNav />
        <header className="tn-header">
          <div>
            <div className="tn-eyebrow">Ideas, with a place to discuss</div>
            <h1>Thread Notes</h1>
          </div>
          <span className="tn-status">
            {status ? DOC_STATUS_LABEL[status] : signedIn ? 'Saves automatically' : 'Saved on this device · log in to sync'}
          </span>
        </header>

        <div className="tn-workspace">
          <aside className="tn-sidebar">
            <button type="button" className="tn-new-note" onClick={createNote}>＋ New note</button>
            <input
              type="search"
              className="tn-search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Find a note…"
              aria-label="Search thread notes"
            />
            <div className="tn-note-list">
              {notes.map(([id, item]) => (
                <button key={id} type="button" className={`tn-note-item${id === currentId ? ' active' : ''}`} onClick={() => { setSelectedId(id); setNewThread(null); setReplyingTo(null); setActiveThreadId(null); }}>
                  <strong>{item.title.trim() || 'Untitled note'}</strong>
                  <span>{relativeDate(item.updatedAt)} · {item.paragraphs.length} paragraph{item.paragraphs.length === 1 ? '' : 's'}</span>
                  {threadCount(item) > 0 && <span className="tn-note-thread-count">💬 {threadCount(item)} open</span>}
                </button>
              ))}
              {notes.length === 0 && <p className="tn-no-notes">{search ? 'No matching notes.' : 'Your notes will show up here.'}</p>}
            </div>
          </aside>

          <section className="tn-editor">
            {note && currentId ? (
              <>
                <div className="tn-document-header">
                  <input
                    className="tn-title"
                    value={note.title}
                    onChange={(event) => updateNote((current) => ({ ...current, title: event.target.value }))}
                    placeholder="Untitled note"
                    aria-label="Note title"
                    maxLength={120}
                  />
                  <span>{threadCount(note)} open thread{threadCount(note) === 1 ? '' : 's'}</span>
                </div>
                <p className="tn-help">Write one paragraph per block. Select a sentence, then start a thread; with no selection, the thread is attached to the full paragraph.</p>

                <div className="tn-paragraphs">
                  {note.paragraphs.map((paragraph, index) => (
                    <article key={paragraph.id} className="tn-paragraph">
                      <div className="tn-paragraph-heading">
                        <span>Paragraph {index + 1}</span>
                        <button
                          type="button"
                          className="tn-thread-button"
                          onMouseDown={(event) => event.preventDefault()}
                          onClick={() => startThread(paragraph.id)}
                          disabled={!paragraph.text.trim()}
                        >
                          ＋ Thread
                        </button>
                      </div>
                      <textarea
                        ref={(element) => {
                          if (element) paragraphInputs.current.set(paragraph.id, element);
                          else paragraphInputs.current.delete(paragraph.id);
                        }}
                        value={paragraph.text}
                        onChange={(event) => updateParagraph(paragraph.id, (current) => ({ ...current, text: event.target.value }))}
                        placeholder="Write a paragraph…"
                        aria-label={`Paragraph ${index + 1}`}
                        rows={Math.max(3, Math.min(12, paragraph.text.split('\n').length + 1))}
                        className="tn-paragraph-input"
                      />

                    </article>
                  ))}
                </div>

                <button
                  type="button"
                  className="tn-add-paragraph"
                  onClick={() => updateNote((current) => ({
                    ...current,
                    paragraphs: [...current.paragraphs, { id: newId(), text: '', threads: [] }],
                  }))}
                >
                  ＋ Add paragraph
                </button>
              </>
            ) : (
              <div className="tn-empty">
                <span>💬</span>
                <h2>Give your ideas a conversation</h2>
                <p>Create a note, write a few paragraphs, and start a thread on any sentence or paragraph.</p>
                <button type="button" className="tn-new-note" onClick={createNote}>＋ Create your first note</button>
              </div>
            )}
          </section>

          <aside className="tn-thread-sidebar">
            <div className="tn-thread-sidebar-header">
              <div>
                {activeThreadEntry && (
                  <button type="button" className="tn-back-threads" onClick={() => { setActiveThreadId(null); setReplyingTo(null); }}>
                    ‹ All threads
                  </button>
                )}
                <h2>{newThread ? 'New thread' : activeThreadEntry ? 'Thread' : 'Threads'}</h2>
                <span>{newThread ? `Paragraph ${(note?.paragraphs.findIndex((p) => p.id === newThread.paragraphId) ?? -1) + 1}` : `${threadEntries.filter((entry) => !entry.thread.resolved).length} open`}</span>
              </div>
              {!newThread && !activeThreadEntry && (
                <button
                  type="button"
                  className={`tn-filter-threads${showResolved ? ' active' : ''}`}
                  onClick={() => { setShowResolved((resolved) => !resolved); setActiveThreadId(null); }}
                >
                  {showResolved ? 'Resolved' : 'Open'}
                </button>
              )}
            </div>

            {newThread ? (
              <div className="tn-sidebar-composer">
                <div className="tn-quote-label">Starting a thread on</div>
                <blockquote>{newThread.quote}</blockquote>
                <textarea
                  autoFocus
                  value={threadDraft}
                  onChange={(event) => setThreadDraft(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) postThread();
                    if (event.key === 'Escape') setNewThread(null);
                  }}
                  placeholder="Start the conversation…"
                  aria-label="Thread message"
                  rows={4}
                />
                <div className="tn-composer-actions">
                  <span>Ctrl/⌘ + Enter to send</span>
                  <button type="button" className="tn-text-button" onClick={() => setNewThread(null)}>Cancel</button>
                  <button type="button" className="tn-send-button" onClick={postThread} disabled={!threadDraft.trim()}>Start thread</button>
                </div>
              </div>
            ) : activeThreadEntry ? (
              <ThreadCard
                thread={activeThreadEntry.thread}
                replying={replyingTo === activeThreadEntry.thread.id}
                replyDraft={replyDraft}
                onReplyDraft={setReplyDraft}
                onStartReply={() => { setReplyingTo(activeThreadEntry.thread.id); setReplyDraft(''); }}
                onCancelReply={() => { setReplyingTo(null); setReplyDraft(''); }}
                onSendReply={() => postReply(activeThreadEntry.paragraphId, activeThreadEntry.thread.id)}
                onToggleResolved={() => toggleResolved(activeThreadEntry.paragraphId, activeThreadEntry.thread.id)}
              />
            ) : note ? (
              <div className="tn-thread-list">
                {visibleThreadEntries.map((entry) => {
                  const lastMessage = entry.thread.messages[entry.thread.messages.length - 1];
                  return (
                    <button
                      key={entry.thread.id}
                      type="button"
                      className="tn-thread-list-item"
                      onClick={() => { setActiveThreadId(entry.thread.id); setReplyingTo(null); }}
                    >
                      <span className="tn-thread-list-meta">
                        <span>{entry.thread.resolved ? '✓ Resolved' : `Paragraph ${entry.paragraphIndex + 1}`}</span>
                        <span>{entry.thread.messages.length} {entry.thread.messages.length === 1 ? 'message' : 'messages'}</span>
                      </span>
                      <blockquote>{entry.thread.quote}</blockquote>
                      {lastMessage && <p>{lastMessage.text}</p>}
                    </button>
                  );
                })}
                {visibleThreadEntries.length === 0 && (
                  <div className="tn-thread-empty">
                    <span>💬</span>
                    <p>{showResolved ? 'No resolved threads yet.' : 'No threads yet.'}</p>
                    <small>Select a sentence or line in the note, then click ＋ Thread.</small>
                  </div>
                )}
              </div>
            ) : (
              <div className="tn-thread-empty">
                <span>💬</span>
                <p>Threads stay alongside your notes.</p>
                <small>Create or select a note to start.</small>
              </div>
            )}
          </aside>
        </div>
      </div>
    </main>
  );
}

function ThreadCard({
  thread,
  replying,
  replyDraft,
  onReplyDraft,
  onStartReply,
  onCancelReply,
  onSendReply,
  onToggleResolved,
}: {
  thread: ParagraphThread;
  replying: boolean;
  replyDraft: string;
  onReplyDraft: (value: string) => void;
  onStartReply: () => void;
  onCancelReply: () => void;
  onSendReply: () => void;
  onToggleResolved: () => void;
}) {
  return (
    <div className={`tn-thread${thread.resolved ? ' resolved' : ''}`}>
      <div className="tn-thread-top">
        <span className="tn-thread-icon">{thread.resolved ? '✓' : '💬'}</span>
        <blockquote>{thread.quote}</blockquote>
        <button type="button" className="tn-resolve" onClick={onToggleResolved}>
          {thread.resolved ? 'Reopen' : 'Resolve'}
        </button>
      </div>
      <div className="tn-messages">
        {thread.messages.map((message) => (
          <div key={message.id} className="tn-message">
            <div className="tn-avatar">Y</div>
            <div>
              <div className="tn-message-meta"><strong>You</strong><span>{new Date(message.createdAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</span></div>
              <p>{message.text}</p>
            </div>
          </div>
        ))}
      </div>
      {!thread.resolved && (replying ? (
        <div className="tn-reply-composer">
          <textarea
            autoFocus
            value={replyDraft}
            onChange={(event) => onReplyDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) onSendReply();
              if (event.key === 'Escape') onCancelReply();
            }}
            placeholder="Write a reply…"
            aria-label="Reply to thread"
            rows={2}
          />
          <div className="tn-composer-actions">
            <span>Ctrl/⌘ + Enter to send</span>
            <button type="button" className="tn-text-button" onClick={onCancelReply}>Cancel</button>
            <button type="button" className="tn-send-button" onClick={onSendReply} disabled={!replyDraft.trim()}>Reply</button>
          </div>
        </div>
      ) : (
        <button type="button" className="tn-reply-link" onClick={onStartReply}>↩ Reply to thread</button>
      ))}
    </div>
  );
}

const CSS = `
.tn-page { min-height: 100vh; padding: 2rem 1rem 4rem; background: #0d1117; color: #e6edf3; }
.tn-shell { max-width: 1160px; margin: 0 auto; display: flex; flex-direction: column; gap: 1.2rem; }
.tn-header { display: flex; justify-content: space-between; align-items: flex-end; gap: 1rem; flex-wrap: wrap; }
.tn-eyebrow { color: #8b949e; font-size: .68rem; letter-spacing: .1em; text-transform: uppercase; }
.tn-header h1 { margin: .25rem 0 0; font-size: 1.7rem; letter-spacing: -.03em; }
.tn-status { color: #8b949e; font-size: .74rem; }
.tn-workspace { min-height: 620px; display: grid; grid-template-columns: 225px minmax(0, 1fr) 325px; overflow: hidden; border: 1px solid #30363d; border-radius: 12px; background: #161b22; }
.tn-sidebar { display: flex; flex-direction: column; gap: .55rem; padding: .8rem; border-right: 1px solid #30363d; background: #11161d; }
.tn-new-note { border: 1px solid #238636; border-radius: 7px; padding: .55rem .7rem; background: #238636; color: white; font: inherit; font-size: .78rem; font-weight: 650; cursor: pointer; text-align: center; }
.tn-new-note:hover { background: #2ea043; }
.tn-search { border: 1px solid #30363d; border-radius: 7px; padding: .48rem .6rem; background: #0d1117; color: #e6edf3; font: inherit; font-size: .76rem; outline: none; }
.tn-search:focus, .tn-title:focus, .tn-paragraph-input:focus, .tn-composer textarea:focus, .tn-reply-composer textarea:focus { border-color: #58a6ff; outline: none; }
.tn-note-list { display: flex; flex-direction: column; gap: .2rem; overflow: auto; }
.tn-note-item { display: flex; flex-direction: column; gap: .26rem; width: 100%; padding: .65rem; border: 1px solid transparent; border-radius: 7px; background: transparent; color: #c9d1d9; text-align: left; cursor: pointer; }
.tn-note-item:hover { background: #1c2128; }
.tn-note-item.active { border-color: #30363d; background: #21262d; }
.tn-note-item strong { overflow: hidden; color: #e6edf3; font-size: .78rem; text-overflow: ellipsis; white-space: nowrap; }
.tn-note-item > span { color: #6e7681; font-size: .67rem; }
.tn-note-item .tn-note-thread-count { color: #58a6ff; }
.tn-no-notes { margin: .4rem; color: #6e7681; font-size: .75rem; }
.tn-editor { min-width: 0; padding: 1.25rem clamp(.8rem, 3vw, 2rem); }
.tn-thread-sidebar { min-width: 0; display: flex; flex-direction: column; gap: .75rem; padding: .85rem; border-left: 1px solid #30363d; background: #11161d; }
.tn-thread-sidebar-header { display: flex; justify-content: space-between; align-items: flex-start; gap: .5rem; }
.tn-thread-sidebar-header h2 { margin: 0; color: #e6edf3; font-size: .9rem; }
.tn-thread-sidebar-header span { display: block; margin-top: .2rem; color: #6e7681; font-size: .66rem; }
.tn-back-threads { display: block; margin: 0 0 .45rem; border: 0; padding: 0; background: transparent; color: #58a6ff; font: inherit; font-size: .68rem; cursor: pointer; }
.tn-filter-threads { border: 1px solid #30363d; border-radius: 999px; padding: .25rem .55rem; background: transparent; color: #8b949e; font: inherit; font-size: .65rem; cursor: pointer; }
.tn-filter-threads.active { border-color: #3fb95088; color: #3fb950; }
.tn-thread-list { display: flex; flex-direction: column; gap: .45rem; overflow: auto; }
.tn-thread-list-item { display: flex; flex-direction: column; gap: .42rem; padding: .65rem; border: 1px solid #30363d; border-radius: 8px; background: #161b22; text-align: left; cursor: pointer; }
.tn-thread-list-item:hover { border-color: #58a6ff88; background: #1c2128; }
.tn-thread-list-meta { display: flex; justify-content: space-between; gap: .4rem; color: #6e7681; font-size: .62rem; }
.tn-thread-list-item blockquote { margin: 0; padding-left: .5rem; border-left: 2px solid #58a6ff; color: #c9d1d9; font-size: .7rem; line-height: 1.45; white-space: pre-wrap; overflow-wrap: anywhere; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.tn-thread-list-item p { margin: 0; color: #8b949e; font-size: .68rem; line-height: 1.4; white-space: pre-wrap; overflow-wrap: anywhere; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.tn-sidebar-composer { padding: .75rem; border: 1px solid #30363d; border-radius: 8px; background: #161b22; }
.tn-thread-empty { display: flex; flex: 1; min-height: 180px; flex-direction: column; align-items: center; justify-content: center; gap: .45rem; padding: 1rem; text-align: center; }
.tn-thread-empty > span { font-size: 1.5rem; }
.tn-thread-empty p { margin: 0; color: #c9d1d9; font-size: .76rem; }
.tn-thread-empty small { color: #6e7681; font-size: .66rem; line-height: 1.45; }
.tn-document-header { display: flex; justify-content: space-between; align-items: center; gap: 1rem; }
.tn-document-header > span { flex: 0 0 auto; color: #8b949e; font-size: .72rem; }
.tn-title { width: 100%; min-width: 0; border: 1px solid transparent; border-radius: 6px; padding: .35rem .45rem; background: transparent; color: #e6edf3; font: inherit; font-size: 1.2rem; font-weight: 650; }
.tn-title:focus { border-color: #30363d; }
.tn-help { margin: .45rem .45rem 1.2rem; color: #8b949e; font-size: .74rem; line-height: 1.5; }
.tn-paragraphs { display: flex; flex-direction: column; gap: .9rem; }
.tn-paragraph { min-width: 0; padding: .8rem; border: 1px solid #30363d; border-radius: 9px; background: #0d1117; }
.tn-paragraph-heading { display: flex; justify-content: space-between; align-items: center; gap: .5rem; margin-bottom: .35rem; color: #6e7681; font-size: .67rem; }
.tn-thread-button { border: 1px solid #30363d; border-radius: 6px; padding: .3rem .55rem; background: #161b22; color: #c9d1d9; font: inherit; font-size: .7rem; cursor: pointer; }
.tn-thread-button:hover:not(:disabled) { border-color: #58a6ff; color: #58a6ff; }
.tn-thread-button:disabled { opacity: .4; cursor: default; }
.tn-paragraph-input { display: block; width: 100%; min-height: 76px; resize: vertical; border: 1px solid transparent; border-radius: 5px; padding: .4rem; background: transparent; color: #e6edf3; font: inherit; font-size: .89rem; line-height: 1.65; }
.tn-paragraph-input::placeholder, .tn-composer textarea::placeholder, .tn-reply-composer textarea::placeholder { color: #6e7681; }
.tn-reply-composer { margin-top: .65rem; padding: .7rem; border: 1px solid #30363d; border-radius: 8px; background: #161b22; }
.tn-quote-label { margin-bottom: .35rem; color: #8b949e; font-size: .66rem; text-transform: uppercase; letter-spacing: .06em; }
.tn-sidebar-composer blockquote, .tn-thread-top blockquote { margin: 0; padding-left: .55rem; border-left: 2px solid #58a6ff; color: #8b949e; font-size: .76rem; line-height: 1.45; white-space: pre-wrap; overflow-wrap: anywhere; }
.tn-sidebar-composer textarea, .tn-reply-composer textarea { display: block; width: 100%; margin-top: .55rem; resize: vertical; border: 1px solid #30363d; border-radius: 6px; padding: .5rem; background: #0d1117; color: #e6edf3; font: inherit; font-size: .78rem; line-height: 1.5; }
.tn-composer-actions { display: flex; justify-content: flex-end; align-items: center; gap: .45rem; margin-top: .45rem; }
.tn-composer-actions > span { flex: 1; color: #6e7681; font-size: .64rem; }
.tn-text-button { border: 0; padding: .35rem .45rem; background: transparent; color: #8b949e; font: inherit; font-size: .7rem; cursor: pointer; }
.tn-send-button { border: 1px solid #238636; border-radius: 6px; padding: .35rem .6rem; background: #238636; color: white; font: inherit; font-size: .7rem; cursor: pointer; }
.tn-send-button:disabled { opacity: .45; cursor: default; }
.tn-thread { padding: .7rem; border: 1px solid #30363d; border-radius: 8px; background: #161b22; }
.tn-thread.resolved { opacity: .7; }
.tn-thread-top { display: flex; align-items: flex-start; gap: .55rem; }
.tn-thread-icon { flex: 0 0 auto; color: #58a6ff; font-size: .8rem; }
.tn-thread.resolved .tn-thread-icon { color: #3fb950; }
.tn-thread-top blockquote { flex: 1; min-width: 0; }
.tn-resolve { flex: 0 0 auto; border: 0; padding: 0; background: transparent; color: #8b949e; font: inherit; font-size: .66rem; cursor: pointer; }
.tn-resolve:hover { color: #e6edf3; }
.tn-messages { display: flex; flex-direction: column; gap: .65rem; margin-top: .7rem; padding-left: .1rem; }
.tn-message { display: flex; align-items: flex-start; gap: .55rem; }
.tn-avatar { width: 23px; height: 23px; flex: 0 0 23px; display: grid; place-items: center; border-radius: 50%; background: #30363d; color: #c9d1d9; font-size: .65rem; font-weight: 700; }
.tn-message-meta { display: flex; align-items: baseline; gap: .5rem; }
.tn-message-meta strong { color: #c9d1d9; font-size: .7rem; }
.tn-message-meta span { color: #6e7681; font-size: .63rem; }
.tn-message p { margin: .18rem 0 0; color: #e6edf3; font-size: .78rem; line-height: 1.5; white-space: pre-wrap; overflow-wrap: anywhere; }
.tn-reply-link { margin: .7rem 0 0 1.8rem; border: 0; padding: 0; background: transparent; color: #8b949e; font: inherit; font-size: .7rem; cursor: pointer; }
.tn-reply-link:hover { color: #58a6ff; }
.tn-add-paragraph { margin-top: .8rem; border: 1px dashed #30363d; border-radius: 7px; padding: .55rem .7rem; background: transparent; color: #8b949e; font: inherit; font-size: .75rem; cursor: pointer; }
.tn-add-paragraph:hover { border-color: #58a6ff; color: #58a6ff; }
.tn-empty { display: flex; min-height: 420px; flex-direction: column; align-items: center; justify-content: center; padding: 2rem; text-align: center; }
.tn-empty > span { font-size: 2rem; }
.tn-empty h2 { margin: .7rem 0 .35rem; font-size: 1rem; }
.tn-empty p { max-width: 340px; margin: 0 0 1rem; color: #8b949e; font-size: .78rem; line-height: 1.5; }
@media (max-width: 720px) {
  .tn-page { padding: 1rem .5rem 3rem; }
  .tn-workspace { grid-template-columns: 1fr; }
  .tn-sidebar { border-right: 0; border-bottom: 1px solid #30363d; }
  .tn-note-list { max-height: 180px; }
  .tn-editor { padding: .9rem .65rem; }
  .tn-thread-sidebar { min-height: 300px; border-top: 1px solid #30363d; border-left: 0; }
  .tn-document-header { align-items: flex-start; }
}
`;
