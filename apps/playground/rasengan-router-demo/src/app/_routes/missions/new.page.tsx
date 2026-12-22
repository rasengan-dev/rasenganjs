import { useRef, useState, type FormEvent } from 'react';
import {
  href,
  useBeforeUnload,
  useBlocker,
  useNavigate,
  useRevalidator,
} from 'rasengan';

export default function NewMission() {
  const navigate = useNavigate();
  const { revalidate } = useRevalidator();
  const [title, setTitle] = useState('');
  const [brief, setBrief] = useState('');
  const [rank, setRank] = useState('C');
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(false);
  const posted = useRef(false);

  const dirty = title !== '' || brief !== '';
  const blocker = useBlocker(() => dirty && !posted.current);
  useBeforeUnload((event) => {
    if (dirty && !posted.current) event.preventDefault();
  });

  async function post(event: FormEvent) {
    event.preventDefault();
    setSending(true);
    setFailed(false);
    try {
      const response = await fetch('/api/missions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, rank, brief }),
      });
      if (!response.ok) throw new Error(response.statusText);
      const { id } = (await response.json()) as { id: string };
      posted.current = true;
      // The count in the header comes from the root layout
      await revalidate({ routes: ['layout'] });
      await navigate(href('/missions/:id', { id }));
    } catch {
      setFailed(true);
      setSending(false);
    }
  }

  return (
    <div className="page narrow">
      <h1>Post a mission</h1>
      <p className="lead">
        The form calls an API route, then reloads what changed. Leaving it half
        filled asks first.
      </p>

      {blocker.state === 'blocked' ? (
        <div
          className="blocked"
          role="alertdialog"
          aria-label="Unposted mission"
        >
          <p>
            Leave for <code>{blocker.location.pathname}</code>? This mission is
            not posted.
          </p>
          <button type="button" className="button" onClick={blocker.reset}>
            Keep writing
          </button>
          <button
            type="button"
            className="button quiet"
            onClick={blocker.proceed}
          >
            Leave
          </button>
        </div>
      ) : null}

      <form onSubmit={post}>
        <label>
          Title
          <input
            required
            maxLength={80}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />
        </label>
        <label>
          Rank
          <select
            value={rank}
            onChange={(event) => setRank(event.target.value)}
          >
            {['S', 'A', 'B', 'C', 'D'].map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </label>
        <label>
          Brief
          <textarea
            rows={4}
            maxLength={400}
            value={brief}
            onChange={(event) => setBrief(event.target.value)}
          />
        </label>
        {failed ? (
          <p role="alert" className="form-error">
            The mission was not posted. Check the title, then try again.
          </p>
        ) : null}
        <button type="submit" className="button" disabled={sending}>
          {sending ? 'Posting…' : 'Post the mission'}
        </button>
      </form>
    </div>
  );
}

NewMission.metadata = {
  title: 'Post a mission',
  description: 'A form that calls an API route.',
};
