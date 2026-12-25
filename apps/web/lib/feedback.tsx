'use client';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Icon } from './ui';

type Ask = { title: string; body: string; action: string; run: () => void };
const Feedback = createContext<{ said: (text: string) => void; ask: (question: Ask) => void }>({ said: () => undefined, ask: () => undefined });
/** `said` confirms what just happened. `ask` checks before something that cannot be undone. */
export const useFeedback = () => useContext(Feedback);

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [text, setText] = useState('');
  const [question, setQuestion] = useState<Ask | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const said = useCallback((t: string) => setText(t), []);
  useEffect(() => {
    if (!text) return;
    const t = setTimeout(() => setText(''), 4000);
    return () => clearTimeout(t);
  }, [text]);
  useEffect(() => {
    if (!question) return;
    dialog.current?.showModal();
    // The safe answer has the focus, so Enter pressed twice does nothing.
    cancel.current?.focus();
  }, [question]);
  return (
    <Feedback.Provider value={{ said, ask: setQuestion }}>
      {children}
      <div role="status" aria-live="polite">
        {text && <div className="toast noprint"><Icon name="check" size={20} />{text}</div>}
      </div>
      <dialog ref={dialog} onClose={() => setQuestion(null)} aria-labelledby="ask-title">
        {question && (
          <form method="dialog">
            <h2 id="ask-title">{question.title}</h2>
            <p className="muted">{question.body}</p>
            <div className="row">
              <button className="danger" onClick={question.run}>{question.action}</button>
              <button ref={cancel} className="secondary">Cancel</button>
            </div>
          </form>
        )}
      </dialog>
    </Feedback.Provider>
  );
}
