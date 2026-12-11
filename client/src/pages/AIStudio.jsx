import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import ResultCard from '../components/ResultCard.jsx';
import { Empty, ErrorBox, Field } from '../components/ui.jsx';

const TABS = [
  { id: 'description', label: 'Description & SEO' },
  { id: 'recommend', label: 'Recommendations' },
  { id: 'inventory', label: 'Low-stock actions' },
  { id: 'faq', label: 'Customer Q&A' },
];

const TONES = ['friendly and professional', 'luxurious and elegant', 'fun and playful', 'concise and technical', 'warm and storytelling'];

// One hook per tab: runs a generation and remembers the latest result.
function useGenerate() {
  const [state, setState] = useState({ loading: false, error: '', result: null, message: '' });
  const run = async (url, body) => {
    setState((s) => ({ ...s, loading: true, error: '', message: '' }));
    try {
      const d = await api.post(url, body);
      setState({ loading: false, error: '', result: d.result || null, message: d.message || '' });
    } catch (e) {
      setState((s) => ({ ...s, loading: false, error: e.message }));
    }
  };
  const setResult = (result) => setState((s) => ({ ...s, result }));
  return { ...state, run, setResult };
}

function Output({ gen }) {
  return (
    <>
      <ErrorBox error={gen.error} />
      {gen.message && <div className="alert alert-ok">{gen.message}</div>}
      {gen.result && <ResultCard key={gen.result._id} result={gen.result} onChange={gen.setResult} onDelete={() => gen.setResult(null)} />}
    </>
  );
}

function ProductSelect({ products, value, onChange }) {
  return (
    <Field label="Product">
      <select value={value} onChange={(e) => onChange(e.target.value)} required>
        <option value="">Choose a product…</option>
        {products.map((p) => (
          <option key={p._id} value={p._id}>
            {p.name}
          </option>
        ))}
      </select>
    </Field>
  );
}

function DescriptionTab({ products, productId, setProductId }) {
  const gen = useGenerate();
  const [tone, setTone] = useState(TONES[0]);
  const product = products.find((p) => p._id === productId);
  return (
    <>
      <form
        className="card pad studio-form"
        onSubmit={(e) => {
          e.preventDefault();
          gen.run('/ai/description', { productId, tone });
        }}
      >
        <p className="muted">Writes a product description, an SEO title (≤60 chars), a meta description and keywords.</p>
        <div className="row">
          <div className="grow">
            <ProductSelect products={products} value={productId} onChange={setProductId} />
          </div>
          <Field label="Tone">
            <select value={tone} onChange={(e) => setTone(e.target.value)}>
              {TONES.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </Field>
        </div>
        {product && (
          <p className="small muted">
            Current SEO title: <em>{product.seoTitle || 'none yet'}</em>
          </p>
        )}
        <button className="btn btn-primary" disabled={!productId || gen.loading}>
          {gen.loading ? 'Writing…' : '✨ Generate'}
        </button>
      </form>
      <Output gen={gen} />
    </>
  );
}

function RecommendTab() {
  const gen = useGenerate();
  const [preferences, setPreferences] = useState('');
  const [budget, setBudget] = useState('');
  return (
    <>
      <form
        className="card pad studio-form"
        onSubmit={(e) => {
          e.preventDefault();
          gen.run('/ai/recommendations', { preferences, budget: budget || undefined });
        }}
      >
        <p className="muted">Describe a customer’s taste and the AI picks from your in-stock products.</p>
        <Field label="Customer preferences">
          <textarea
            rows={3}
            value={preferences}
            onChange={(e) => setPreferences(e.target.value)}
            placeholder="e.g. Loves running and the outdoors, wants something lightweight, gift for a friend who listens to a lot of music"
            required
            maxLength={600}
          />
        </Field>
        <div className="row">
          <Field label="Max budget" hint="optional">
            <input type="number" min="0" step="0.01" value={budget} onChange={(e) => setBudget(e.target.value)} />
          </Field>
        </div>
        <button className="btn btn-primary" disabled={!preferences.trim() || gen.loading}>
          {gen.loading ? 'Finding matches…' : '✨ Recommend products'}
        </button>
      </form>
      <Output gen={gen} />
    </>
  );
}

function InventoryTab() {
  const gen = useGenerate();
  return (
    <>
      <div className="card pad studio-form">
        <p className="muted">
          Looks at every product at or below its low-stock alert level, works out how many days of stock are left from recent sales, and suggests what to do.
        </p>
        <button className="btn btn-primary" onClick={() => gen.run('/ai/inventory')} disabled={gen.loading}>
          {gen.loading ? 'Analyzing stock…' : '✨ Analyze low-stock products'}
        </button>
      </div>
      <Output gen={gen} />
    </>
  );
}

function FaqTab({ products, productId, setProductId }) {
  const gen = useGenerate();
  const [question, setQuestion] = useState('');
  return (
    <>
      <form
        className="card pad studio-form"
        onSubmit={(e) => {
          e.preventDefault();
          gen.run('/ai/faq', { productId, question: question.trim() || undefined });
        }}
      >
        <p className="muted">Answer a customer’s question about a product, or generate common Q&amp;As. Answers use only your product data.</p>
        <ProductSelect products={products} value={productId} onChange={setProductId} />
        <Field label="Customer question" hint="leave empty to generate common Q&As">
          <input value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Is this good for long-distance running?" maxLength={500} />
        </Field>
        <button className="btn btn-primary" disabled={!productId || gen.loading}>
          {gen.loading ? 'Thinking…' : question.trim() ? '✨ Answer question' : '✨ Generate common Q&As'}
        </button>
      </form>
      <Output gen={gen} />
    </>
  );
}

export default function AIStudio() {
  const [params, setParams] = useSearchParams();
  const tab = TABS.some((t) => t.id === params.get('tab')) ? params.get('tab') : 'description';
  const [productId, setProductId] = useState(params.get('product') || '');
  const [products, setProducts] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/products?limit=100&sort=name')
      .then((d) => setProducts(d.items))
      .catch((e) => setError(e.message));
  }, []);

  const needsProducts = tab === 'description' || tab === 'faq';

  return (
    <>
      <div className="page-head">
        <div>
          <h1>AI Studio</h1>
          <p className="muted">Generate suggestions, then edit and save the ones you like.</p>
        </div>
      </div>

      <div className="tabs" role="tablist">
        {TABS.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} className={tab === t.id ? 'active' : ''} onClick={() => setParams({ tab: t.id })}>
            {t.label}
          </button>
        ))}
      </div>

      <ErrorBox error={error} />
      {needsProducts && products && products.length === 0 && <Empty>Add a product first, then come back to generate content for it.</Empty>}

      {/* Every tab stays mounted so results survive switching between tabs. */}
      <div className="tab-panels">
        <div hidden={tab !== 'description'}>{products && products.length > 0 && <DescriptionTab products={products} productId={productId} setProductId={setProductId} />}</div>
        <div hidden={tab !== 'recommend'}>
          <RecommendTab />
        </div>
        <div hidden={tab !== 'inventory'}>
          <InventoryTab />
        </div>
        <div hidden={tab !== 'faq'}>{products && products.length > 0 && <FaqTab products={products} productId={productId} setProductId={setProductId} />}</div>
      </div>
    </>
  );
}
