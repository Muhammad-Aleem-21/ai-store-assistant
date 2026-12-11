import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { TYPE_LABELS, count, money, when } from '../format.js';
import ResultCard from '../components/ResultCard.jsx';
import { Badge, Empty, ErrorBox, Spinner } from '../components/ui.jsx';

function Stat({ label, value, tone, note }) {
  return (
    <div className={`card stat ${tone ? `stat-${tone}` : ''}`}>
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value}</div>
      {note && <div className="muted small">{note}</div>}
    </div>
  );
}

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [aiStatus, setAiStatus] = useState(null);
  const [error, setError] = useState('');
  const [generating, setGenerating] = useState(false);

  const load = () =>
    api
      .get('/dashboard')
      .then(setData)
      .catch((e) => setError(e.message));

  useEffect(() => {
    load();
    api.get('/ai/status').then(setAiStatus).catch(() => {});
  }, []);

  const generate = async () => {
    setGenerating(true);
    setError('');
    try {
      const d = await api.post('/ai/insights');
      setData((prev) => ({ ...prev, latestInsights: d.result }));
      load();
    } catch (e) {
      setError(e.message);
    } finally {
      setGenerating(false);
    }
  };

  if (!data) return error ? <ErrorBox error={error} /> : <Spinner label="Loading dashboard…" />;

  const { stats, ai, latestInsights, recentResults } = data;
  const maxProducts = Math.max(1, ...stats.byCategory.map((c) => c.products));
  const noAiKeys = aiStatus && !aiStatus.groq.enabled && !aiStatus.gemini.enabled;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Dashboard</h1>
          <p className="muted">Your store at a glance, with AI insights.</p>
        </div>
      </div>

      {noAiKeys && (
        <div className="alert alert-warn">
          No AI key is configured yet. Add <code>GROQ_API_KEY</code> and/or <code>GEMINI_API_KEY</code> to <code>server/.env</code> and
          restart the server to turn on the AI features.
        </div>
      )}

      <div className="grid-stats">
        <Stat label="Products" value={count(stats.totalProducts)} note={`${stats.byCategory.length} categories`} />
        <Stat label="Units in stock" value={count(stats.totalUnits)} />
        <Stat label="Inventory value" value={money(stats.inventoryValue)} note="at selling price" />
        <Stat label="Est. revenue (30d)" value={money(stats.estRevenue30d)} note={`${count(stats.unitsSold30d)} units sold`} />
        <Stat label="Low stock" value={count(stats.lowStock)} tone={stats.lowStock ? 'warn' : ''} />
        <Stat label="Out of stock" value={count(stats.outOfStock)} tone={stats.outOfStock ? 'bad' : ''} />
      </div>

      <div className="grid-2">
        <section className="card pad">
          <h2>Products by category</h2>
          {stats.byCategory.length === 0 ? (
            <Empty>
              No products yet. <Link to="/products">Add one</Link>.
            </Empty>
          ) : (
            <ul className="bars">
              {stats.byCategory.map((c) => (
                <li key={c.category}>
                  <div className="bar-label">
                    <span>{c.category}</span>
                    <span className="muted">
                      {c.products} product{c.products === 1 ? '' : 's'} · {count(c.units)} units
                      {c.lowStock ? ` · ${c.lowStock} low` : ''}
                    </span>
                  </div>
                  <div className="bar-track">
                    <div className="bar-fill" style={{ width: `${(c.products / maxProducts) * 100}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card pad">
          <div className="section-head">
            <h2>Needs restocking</h2>
            <Link to="/ai?tab=inventory" className="btn btn-sm">
              ✨ Ask AI what to do
            </Link>
          </div>
          {stats.lowStockItems.length === 0 ? (
            <Empty>Nothing is low on stock. 🎉</Empty>
          ) : (
            <table className="compact">
              <tbody>
                {stats.lowStockItems.map((p) => (
                  <tr key={p._id}>
                    <td>
                      <strong>{p.name}</strong>
                      <div className="muted small">{p.category}</div>
                    </td>
                    <td className="num">
                      {p.stock} / {p.lowStockThreshold}
                    </td>
                    <td className="num">
                      <Badge tone={p.stock <= 0 ? 'bad' : 'warn'}>{p.stock <= 0 ? 'Out' : 'Low'}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>

      <div className="grid-2">
        <section className="card pad">
          <h2>Top sellers (30 days)</h2>
          {stats.topSellers.length === 0 ? (
            <Empty>Add “units sold” to your products to see best sellers.</Empty>
          ) : (
            <table className="compact">
              <tbody>
                {stats.topSellers.map((p) => (
                  <tr key={p._id}>
                    <td>
                      <strong>{p.name}</strong>
                      <div className="muted small">{p.category}</div>
                    </td>
                    <td className="num">{count(p.unitsSold30d)} sold</td>
                    <td className="num muted">{count(p.stock)} left</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <section className="card pad">
          <h2>AI activity</h2>
          <div className="ai-counts">
            <div>
              <strong>{ai.total}</strong>
              <span>generated</span>
            </div>
            <div>
              <strong>{ai.saved}</strong>
              <span>saved</span>
            </div>
            <div>
              <strong>{ai.applied}</strong>
              <span>applied</span>
            </div>
            <div>
              <strong>{ai.draft}</strong>
              <span>to review</span>
            </div>
          </div>
          {recentResults.length === 0 ? (
            <Empty>Nothing yet. Try the AI Studio.</Empty>
          ) : (
            <ul className="recent">
              {recentResults.map((r) => (
                <li key={r._id}>
                  <span>{r.title || TYPE_LABELS[r.type]}</span>
                  <span className="muted small">{when(r.createdAt)}</span>
                </li>
              ))}
            </ul>
          )}
          <Link to="/suggestions" className="small">
            See all suggestions →
          </Link>
        </section>
      </div>

      <section className="insights-block">
        <div className="section-head">
          <h2>✨ AI insights</h2>
          <button className="btn btn-primary" onClick={generate} disabled={generating}>
            {generating ? 'Analyzing your store…' : latestInsights ? 'Refresh insights' : 'Generate insights'}
          </button>
        </div>
        <ErrorBox error={error} />
        {latestInsights ? (
          <ResultCard key={latestInsights._id} result={latestInsights} onChange={(r) => setData((d) => ({ ...d, latestInsights: r }))} onDelete={() => { setData((d) => ({ ...d, latestInsights: null })); load(); }} />
        ) : (
          <Empty>No insights yet. Generate them to get an AI read on stock, categories and sales.</Empty>
        )}
      </section>
    </>
  );
}
