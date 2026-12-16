import { useEffect, useId, useState, type CSSProperties, type ReactNode } from 'react';
import { DEMO_MODE } from '../../shared/demo/demoMode';

interface FaqItemProps {
  /** Anchor id, so a link such as /#privacy can open this answer. */
  anchor?: string;
  /** Position in the list, used to stagger the entrance animation. */
  index: number;
  question: string;
  children: ReactNode;
}

function FaqItem({ anchor, index, question, children }: FaqItemProps) {
  const [open, setOpen] = useState(false);
  const uid = useId();
  const buttonId = `${uid}-q`;
  const panelId = `${uid}-a`;

  useEffect(() => {
    if (!anchor) return;
    const openFromHash = () => {
      if (window.location.hash === `#${anchor}`) setOpen(true);
    };
    openFromHash();
    window.addEventListener('hashchange', openFromHash);
    return () => window.removeEventListener('hashchange', openFromHash);
  }, [anchor]);

  // The class stays constant and the state lives in data-open, because the scroll
  // reveal adds and removes classes on this element and React must not overwrite them.
  return (
    <div className="qa" id={anchor} data-r data-open={open} style={{ '--d': index } as CSSProperties}>
      <h3>
        <button
          type="button"
          className="q"
          id={buttonId}
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((value) => !value)}
        >
          {question}
          <i className="ph ph-caret-down" aria-hidden="true"></i>
        </button>
      </h3>
      <div className="a" id={panelId} role="region" aria-labelledby={buttonId}>
        <div>
          <p className="b6">{children}</p>
        </div>
      </div>
    </div>
  );
}

export function LandingFaq() {
  return (
    <div className="faq">
      <FaqItem index={0} question="What is Kanbot?">
        A sprint board with an AI assistant. You keep a backlog, run a sprint, drag cards to done and ask the
        assistant for help along the way.
      </FaqItem>
      <FaqItem index={1} question="Who is Kanbot for?">
        Solo developers and small teams who want a simple sprint board, without the weight of a big project tool.
      </FaqItem>
      <FaqItem index={2} question="What can the assistant do?">
        It drafts todos from a short description, plans a sprint, writes a sprint summary and answers questions
        about your board.
      </FaqItem>
      <FaqItem index={3} question="How does a sprint work?">
        Fill the backlog, pick the todos that fit and start the sprint. Move cards across the board as you work.
        When you complete the sprint, unfinished todos are carried over instead of being deleted.
      </FaqItem>
      <FaqItem anchor="privacy" index={4} question="Is my data private?">
        {DEMO_MODE
          ? 'In the demo, your data stays on your own device. Nothing is sent to a server, and the Reset demo button restores the sample data.'
          : 'Your projects, sprints and todos are saved to your account.'}
      </FaqItem>
    </div>
  );
}
