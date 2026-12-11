import { useState } from 'react';
import { api } from '../api.js';
import { ErrorBox, Field } from './ui.jsx';

const toForm = (p) => ({
  name: p?.name || '',
  sku: p?.sku || '',
  category: p?.category || '',
  price: p?.price ?? '',
  stock: p?.stock ?? 0,
  lowStockThreshold: p?.lowStockThreshold ?? 10,
  unitsSold30d: p?.unitsSold30d ?? 0,
  tags: (p?.tags || []).join(', '),
  description: p?.description || '',
  seoTitle: p?.seoTitle || '',
  metaDescription: p?.metaDescription || '',
  keywords: (p?.keywords || []).join(', '),
});

export default function ProductForm({ product, categories, onSaved, onCancel }) {
  const [form, setForm] = useState(toForm(product));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const data = product ? await api.put(`/products/${product._id}`, form) : await api.post('/products', form);
      onSaved(data.product);
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="form-grid">
      <ErrorBox error={error} />

      <Field label="Product name" className="span-2">
        <input value={form.name} onChange={set('name')} required maxLength={150} autoFocus />
      </Field>

      <Field label="Category">
        <input value={form.category} onChange={set('category')} required list="category-options" maxLength={60} />
        <datalist id="category-options">
          {categories.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
      </Field>
      <Field label="SKU" hint="optional">
        <input value={form.sku} onChange={set('sku')} maxLength={60} />
      </Field>

      <Field label="Price">
        <input type="number" min="0" step="0.01" value={form.price} onChange={set('price')} required />
      </Field>
      <Field label="Stock quantity">
        <input type="number" min="0" step="1" value={form.stock} onChange={set('stock')} required />
      </Field>
      <Field label="Low-stock alert at" hint="units">
        <input type="number" min="0" step="1" value={form.lowStockThreshold} onChange={set('lowStockThreshold')} />
      </Field>
      <Field label="Units sold, last 30 days" hint="helps AI predict stock-outs">
        <input type="number" min="0" step="1" value={form.unitsSold30d} onChange={set('unitsSold30d')} />
      </Field>

      <Field label="Tags" hint="comma separated" className="span-2">
        <input value={form.tags} onChange={set('tags')} placeholder="running, lightweight, mens" />
      </Field>

      <Field label="Description" className="span-2">
        <textarea rows={4} value={form.description} onChange={set('description')} maxLength={5000} />
      </Field>
      <Field label="SEO title" hint={`${form.seoTitle.length}/60`} className="span-2">
        <input value={form.seoTitle} onChange={set('seoTitle')} maxLength={120} />
      </Field>
      <Field label="Meta description" hint={`${form.metaDescription.length}/155`} className="span-2">
        <textarea rows={2} value={form.metaDescription} onChange={set('metaDescription')} maxLength={300} />
      </Field>
      <Field label="SEO keywords" hint="comma separated" className="span-2">
        <input value={form.keywords} onChange={set('keywords')} />
      </Field>

      <div className="form-actions span-2">
        <button type="button" className="btn" onClick={onCancel}>
          Cancel
        </button>
        <button className="btn btn-primary" disabled={saving}>
          {saving ? 'Saving…' : product ? 'Save changes' : 'Add product'}
        </button>
      </div>
    </form>
  );
}
