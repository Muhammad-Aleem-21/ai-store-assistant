import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { TYPE_LABELS, when } from '../format.js';
import { Badge, ErrorBox } from './ui.jsx';
import ResultEditor from './ResultEditor.jsx';

const STATUS = {
  draft: { tone: 'neutral', label: 'Draft' },
  saved: { tone: 'accent', label: 'Saved' },
  applied: { tone: 'good', label: 'Applied' },
};

// Shows one AI suggestion: review it, edit it, save it, apply it to the product, or delete it.
export default function ResultCard({ result, onChange, onDelete, defaultOpen = true }) {
  const [draft, setDraft] = useState(result.output);
  const [dirty, setDirty] = useState(false);
  const [version, setVersion] = useState(0); // remounts the editor when edits are discarded
  const [open, setOpen] = useState(defaultOpen);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    setDraft(result.output);
    setDirty(false);
    setVersion((v) => v + 1);
  }, [result._id, result.updatedAt]);

  const canApply = ['description', 'faq'].includes(result.type) && Boolean(result.product);
  const productName = result.product?.name;
  const status = STATUS[result.status] || STATUS.draft;

  const edit = (next) => {
    setDraft(next);
    setDirty(true);
    setNotice('');
  };

  const run = async (name, fn) => {
    setBusy(name);
    setError('');
    setNotice('');
    try {
      await fn();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy('');
    }
  };

  const save = () =>
    run('save', async () => {
      const body = { output: draft };
      if (result.status === 'draft') body.status = 'saved';
      const data = await api.put(`/ai-results/${result._id}`, body);
      onChange(data.result);
      setNotice('Saved to your suggestions.');
    });

  const apply = () =>
    run('apply', async () => {
      if (dirty) await api.put(`/ai-results/${result._id}`, { output: draft });
      const data = await api.post(`/ai-results/${result._id}/apply`);
      onChange(data.result);
      setNotice(result.type === 'faq' ? 'Added to the product’s Q&A.' : 'Applied to the product.');
    });

  const remove = () => {
    if (!window.confirm('Delete this suggestion?')) return;
    return run('delete', async () => {
      await api.del(`/ai-results/${result._id}`);
      onDelete(result._id);
    });
  };

  return (
    <section className="card result">
      <header className="result-head" onClick={() => setOpen((o) => !o)}>
        <div>
          <div className="result-title">{result.title || TYPE_LABELS[result.type]}</div>
          <div className="muted small">
            {TYPE_LABELS[result.type]}
            {productName ? ` · ${productName}` : ''} · {when(result.createdAt)} · by {result.provider}
            {result.model ? ` (${result.model})` : ''}
          </div>
        </div>
        <div className="result-badges">
          {dirty && <Badge tone="warn">Unsaved edits</Badge>}
          <Badge tone={status.tone}>{status.label}</Badge>
          <span className="chev" aria-hidden="true">
            {open ? '▾' : '▸'}
          </span>
        </div>
      </header>

      {open && (
        <div className="result-body">
          <ResultEditor key={version} type={result.type} value={draft} onChange={edit} />
          <ErrorBox error={error} />
          {notice && <div className="alert alert-ok">{notice}</div>}

          <div className="result-actions">
            <button className="btn" onClick={save} disabled={Boolean(busy)}>
              {busy === 'save' ? 'Saving…' : result.status === 'draft' ? 'Save suggestion' : 'Save changes'}
            </button>
            {canApply && (
              <button className="btn btn-primary" onClick={apply} disabled={Boolean(busy)}>
                {busy === 'apply' ? 'Applying…' : result.type === 'faq' ? 'Add to product Q&A' : 'Apply to product'}
              </button>
            )}
            {dirty && (
              <button
                className="btn btn-ghost"
                onClick={() => {
                  setDraft(result.output);
                  setDirty(false);
                  setVersion((v) => v + 1);
                }}
                disabled={Boolean(busy)}
              >
                Discard edits
              </button>
            )}
            <button className="btn btn-danger-ghost push" onClick={remove} disabled={Boolean(busy)}>
              Delete
            </button>
          </div>
          {!canApply && result.status === 'draft' && (
            <p className="muted small">Save keeps this in your Suggestions list so you can come back to it.</p>
          )}
        </div>
      )}
    </section>
  );
}
