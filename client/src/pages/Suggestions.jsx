import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { TYPE_LABELS, count } from '../format.js';
import ResultCard from '../components/ResultCard.jsx';
import { Empty, ErrorBox, Pager, Spinner } from '../components/ui.jsx';

export default function Suggestions() {
  const [type, setType] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const params = new URLSearchParams({ page, limit: 10 });
      if (type) params.set('type', type);
      if (status) params.set('status', status);
      setData(await api.get(`/ai-results?${params}`));
    } catch (e) {
      setError(e.message);
    }
  }, [page, type, status]);

  useEffect(() => {
    load();
  }, [load]);

  const replace = (updated) => setData((d) => ({ ...d, items: d.items.map((i) => (i._id === updated._id ? updated : i)) }));
  const remove = (id) => {
    setData((d) => ({ ...d, items: d.items.filter((i) => i._id !== id), total: d.total - 1 }));
    load();
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Suggestions</h1>
          <p className="muted">{data ? `${count(data.total)} AI suggestions` : 'Loading…'} · open one to edit, save or apply it.</p>
        </div>
      </div>

      <div className="toolbar">
        <select
          value={type}
          onChange={(e) => {
            setType(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All types</option>
          {Object.entries(TYPE_LABELS).map(([id, label]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
        >
          <option value="">Any status</option>
          <option value="draft">Draft</option>
          <option value="saved">Saved</option>
          <option value="applied">Applied</option>
        </select>
      </div>

      <ErrorBox error={error} />
      {!data && !error && <Spinner label="Loading suggestions…" />}
      {data && data.items.length === 0 && <Empty>No suggestions here yet. Generate some in the AI Studio.</Empty>}

      <div className="stack">
        {data?.items.map((r) => (
          <ResultCard key={r._id} result={r} defaultOpen={false} onChange={replace} onDelete={remove} />
        ))}
      </div>

      {data && <Pager page={data.page} pages={data.pages} onChange={setPage} />}
    </>
  );
}
