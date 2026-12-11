import { useState } from 'react';
import { Badge, Field } from './ui.jsx';
import { money } from '../format.js';

// A textarea that edits a list of strings (one per line, or comma separated).
// It keeps its own text so typing a trailing newline or comma works naturally.
function ListInput({ value, onChange, rows = 4, comma = false, placeholder }) {
  const [text, setText] = useState((value || []).join(comma ? ', ' : '\n'));
  return (
    <textarea
      rows={rows}
      value={text}
      placeholder={placeholder}
      onChange={(e) => {
        setText(e.target.value);
        onChange(
          e.target.value
            .split(comma ? ',' : '\n')
            .map((s) => s.trim())
            .filter(Boolean)
        );
      }}
    />
  );
}

const Counter = ({ text, max }) => (
  <span className={text.length > max ? 'over' : ''}>
    {text.length}/{max}
  </span>
);

const patchItem = (o, key, i, changes) => ({ ...o, [key]: o[key].map((x, idx) => (idx === i ? { ...x, ...changes } : x)) });
const dropItem = (o, key, i) => ({ ...o, [key]: o[key].filter((_, idx) => idx !== i) });

function DescriptionEditor({ o, onChange }) {
  return (
    <div className="editor">
      <Field label="SEO title" hint={<Counter text={o.title} max={60} />}>
        <input value={o.title} onChange={(e) => onChange({ ...o, title: e.target.value })} />
      </Field>
      <Field label="Meta description" hint={<Counter text={o.metaDescription} max={155} />}>
        <textarea rows={2} value={o.metaDescription} onChange={(e) => onChange({ ...o, metaDescription: e.target.value })} />
      </Field>
      <Field label="Product description">
        <textarea rows={7} value={o.description} onChange={(e) => onChange({ ...o, description: e.target.value })} />
      </Field>
      <Field label="Feature bullets" hint="one per line">
        <ListInput value={o.bulletPoints} onChange={(v) => onChange({ ...o, bulletPoints: v })} rows={4} />
      </Field>
      <Field label="Keywords" hint="comma separated">
        <ListInput value={o.keywords} onChange={(v) => onChange({ ...o, keywords: v })} rows={2} comma />
      </Field>
    </div>
  );
}

function RecommendationEditor({ o, onChange }) {
  return (
    <div className="editor">
      <Field label="Summary">
        <textarea rows={2} value={o.summary} onChange={(e) => onChange({ ...o, summary: e.target.value })} />
      </Field>
      {o.recommendations.length === 0 && <p className="muted">All recommendations were removed.</p>}
      {o.recommendations.map((r, i) => (
        <div className="item" key={r.productId || i}>
          <div className="item-head">
            <strong>{r.name}</strong>
            <span className="muted">{r.category}</span>
            <span>{money(r.price)}</span>
            <Badge tone="accent">Match {r.matchScore}/10</Badge>
            <button className="btn btn-ghost btn-sm push" onClick={() => onChange(dropItem(o, 'recommendations', i))}>
              Remove
            </button>
          </div>
          <Field label="Why it fits">
            <textarea rows={2} value={r.reason} onChange={(e) => onChange(patchItem(o, 'recommendations', i, { reason: e.target.value }))} />
          </Field>
        </div>
      ))}
    </div>
  );
}

const URGENCY_TONE = { critical: 'bad', high: 'warn', medium: 'accent', low: 'neutral' };

function InventoryEditor({ o, onChange }) {
  return (
    <div className="editor">
      <Field label="Summary">
        <textarea rows={2} value={o.summary} onChange={(e) => onChange({ ...o, summary: e.target.value })} />
      </Field>
      {o.actions.map((a, i) => (
        <div className="item" key={a.productId || i}>
          <div className="item-head">
            <strong>{a.name}</strong>
            <span className="muted">
              {a.stock} in stock · {a.daysLeft == null ? 'no recent sales' : `~${a.daysLeft} days left`}
            </span>
            <Badge tone={URGENCY_TONE[a.urgency]}>{a.urgency}</Badge>
            <button className="btn btn-ghost btn-sm push" onClick={() => onChange(dropItem(o, 'actions', i))}>
              Remove
            </button>
          </div>
          <div className="row">
            <Field label="Urgency">
              <select value={a.urgency} onChange={(e) => onChange(patchItem(o, 'actions', i, { urgency: e.target.value }))}>
                {['critical', 'high', 'medium', 'low'].map((u) => (
                  <option key={u}>{u}</option>
                ))}
              </select>
            </Field>
            <Field label="Action" className="grow">
              <input value={a.action} onChange={(e) => onChange(patchItem(o, 'actions', i, { action: e.target.value }))} />
            </Field>
            <Field label="Reorder qty">
              <input
                type="number"
                min="0"
                value={a.suggestedReorderQty}
                onChange={(e) => onChange(patchItem(o, 'actions', i, { suggestedReorderQty: Number(e.target.value) }))}
              />
            </Field>
          </div>
          <Field label="Reason">
            <textarea rows={2} value={a.reason} onChange={(e) => onChange(patchItem(o, 'actions', i, { reason: e.target.value }))} />
          </Field>
        </div>
      ))}
    </div>
  );
}

const INSIGHT_TONE = { opportunity: 'good', risk: 'bad', info: 'neutral' };

function InsightsEditor({ o, onChange }) {
  return (
    <div className="editor">
      <Field label="Headline">
        <textarea rows={2} value={o.headline} onChange={(e) => onChange({ ...o, headline: e.target.value })} />
      </Field>
      {o.insights.map((ins, i) => (
        <div className="item" key={i}>
          <div className="item-head">
            <Badge tone={INSIGHT_TONE[ins.type]}>{ins.type}</Badge>
            <select value={ins.type} onChange={(e) => onChange(patchItem(o, 'insights', i, { type: e.target.value }))}>
              {['opportunity', 'risk', 'info'].map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
            <button className="btn btn-ghost btn-sm push" onClick={() => onChange(dropItem(o, 'insights', i))}>
              Remove
            </button>
          </div>
          <Field label="Title">
            <input value={ins.title} onChange={(e) => onChange(patchItem(o, 'insights', i, { title: e.target.value }))} />
          </Field>
          <Field label="Detail">
            <textarea rows={2} value={ins.detail} onChange={(e) => onChange(patchItem(o, 'insights', i, { detail: e.target.value }))} />
          </Field>
        </div>
      ))}
      <Field label="Recommended actions" hint="one per line">
        <ListInput value={o.recommendedActions} onChange={(v) => onChange({ ...o, recommendedActions: v })} rows={4} />
      </Field>
    </div>
  );
}

function FaqEditor({ o, onChange }) {
  return (
    <div className="editor">
      {o.answer !== undefined && (
        <>
          <div className="item">
            <div className="item-head">
              <strong>Customer asked:</strong>
              <span>{o.question}</span>
            </div>
            <div className="item-head">
              <Badge tone={o.confidence === 'high' ? 'good' : o.confidence === 'low' ? 'bad' : 'warn'}>
                {o.confidence} confidence
              </Badge>
              <label className="check">
                <input
                  type="checkbox"
                  checked={o.needsHumanReview}
                  onChange={(e) => onChange({ ...o, needsHumanReview: e.target.checked })}
                />
                Needs a human to double-check
              </label>
            </div>
          </div>
          <Field label="Answer to send">
            <textarea rows={4} value={o.answer} onChange={(e) => onChange({ ...o, answer: e.target.value })} />
          </Field>
        </>
      )}
      {o.faqs?.map((f, i) => (
        <div className="item" key={i}>
          <div className="item-head">
            <strong>Q&amp;A {i + 1}</strong>
            <button className="btn btn-ghost btn-sm push" onClick={() => onChange(dropItem(o, 'faqs', i))}>
              Remove
            </button>
          </div>
          <Field label="Question">
            <input value={f.question} onChange={(e) => onChange(patchItem(o, 'faqs', i, { question: e.target.value }))} />
          </Field>
          <Field label="Answer">
            <textarea rows={3} value={f.answer} onChange={(e) => onChange(patchItem(o, 'faqs', i, { answer: e.target.value }))} />
          </Field>
        </div>
      ))}
      {o.faqs && (
        <button className="btn btn-sm" onClick={() => onChange({ ...o, faqs: [...o.faqs, { question: '', answer: '' }] })}>
          + Add a Q&amp;A
        </button>
      )}
    </div>
  );
}

const editors = {
  description: DescriptionEditor,
  recommendation: RecommendationEditor,
  inventory: InventoryEditor,
  insights: InsightsEditor,
  faq: FaqEditor,
};

export default function ResultEditor({ type, value, onChange }) {
  const Editor = editors[type];
  if (!Editor) return <pre>{JSON.stringify(value, null, 2)}</pre>;
  return <Editor o={value} onChange={onChange} />;
}
