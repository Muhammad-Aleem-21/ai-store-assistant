import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { count, money } from '../format.js';
import Modal from '../components/Modal.jsx';
import ProductForm from '../components/ProductForm.jsx';
import { Badge, Empty, ErrorBox, Pager, Spinner, stockLabel, stockTone } from '../components/ui.jsx';

export default function Products() {
  const navigate = useNavigate();
  const [filters, setFilters] = useState({ q: '', category: '', status: '', sort: '-createdAt' });
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [categories, setCategories] = useState([]);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(undefined); // undefined = closed, null = new, object = edit

  // wait a moment after typing before searching
  useEffect(() => {
    const t = setTimeout(() => {
      setFilters((f) => ({ ...f, q: search }));
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(async () => {
    setError('');
    try {
      const params = new URLSearchParams({ page, limit: 15, sort: filters.sort });
      if (filters.q) params.set('q', filters.q);
      if (filters.category) params.set('category', filters.category);
      if (filters.status) params.set('status', filters.status);
      const [list, cats] = await Promise.all([api.get(`/products?${params}`), api.get('/products/categories')]);
      setData(list);
      setCategories(cats.categories);
    } catch (err) {
      setError(err.message);
    }
  }, [page, filters]);

  useEffect(() => {
    load();
  }, [load]);

  const setFilter = (key) => (e) => {
    setFilters((f) => ({ ...f, [key]: e.target.value }));
    setPage(1);
  };

  const remove = async (p) => {
    if (!window.confirm(`Delete "${p.name}"? Its AI suggestions will be deleted too.`)) return;
    try {
      await api.del(`/products/${p._id}`);
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Products</h1>
          <p className="muted">{data ? `${count(data.total)} products` : 'Loading…'}</p>
        </div>
        <button className="btn btn-primary" onClick={() => setEditing(null)}>
          + Add product
        </button>
      </div>

      <div className="toolbar">
        <input type="search" placeholder="Search name, SKU, tag…" value={search} onChange={(e) => setSearch(e.target.value)} />
        <select value={filters.category} onChange={setFilter('category')}>
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <select value={filters.status} onChange={setFilter('status')}>
          <option value="">Any stock level</option>
          <option value="ok">In stock</option>
          <option value="low">Low stock</option>
          <option value="out">Out of stock</option>
        </select>
        <select value={filters.sort} onChange={setFilter('sort')}>
          <option value="-createdAt">Newest first</option>
          <option value="name">Name A–Z</option>
          <option value="price">Price: low to high</option>
          <option value="-price">Price: high to low</option>
          <option value="stock">Stock: low to high</option>
          <option value="-unitsSold30d">Best sellers</option>
        </select>
      </div>

      <ErrorBox error={error} />

      {!data && !error && <Spinner label="Loading products…" />}
      {data && data.items.length === 0 && (
        <Empty>
          No products found. {filters.q || filters.category || filters.status ? 'Try clearing the filters.' : 'Add your first product to get started.'}
        </Empty>
      )}

      {data && data.items.length > 0 && (
        <div className="card table-wrap">
          <table>
            <thead>
              <tr>
                <th>Product</th>
                <th>Category</th>
                <th className="num">Price</th>
                <th className="num">Stock</th>
                <th className="num">Sold (30d)</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {data.items.map((p) => (
                <tr key={p._id}>
                  <td>
                    <strong>{p.name}</strong>
                    <div className="muted small">
                      {p.sku || 'No SKU'}
                      {p.seoTitle ? ' · SEO ✓' : ''}
                    </div>
                  </td>
                  <td>{p.category}</td>
                  <td className="num">{money(p.price)}</td>
                  <td className="num">
                    {count(p.stock)} <Badge tone={stockTone(p.stockStatus)}>{stockLabel(p.stockStatus)}</Badge>
                  </td>
                  <td className="num">{count(p.unitsSold30d)}</td>
                  <td className="actions">
                    <button className="btn btn-sm" onClick={() => navigate(`/ai?tab=description&product=${p._id}`)}>
                      ✨ AI
                    </button>
                    <button className="btn btn-sm" onClick={() => setEditing(p)}>
                      Edit
                    </button>
                    <button className="btn btn-sm btn-danger-ghost" onClick={() => remove(p)}>
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {data && <Pager page={data.page} pages={data.pages} onChange={setPage} />}

      {editing !== undefined && (
        <Modal title={editing ? 'Edit product' : 'Add product'} onClose={() => setEditing(undefined)}>
          <ProductForm
            product={editing}
            categories={categories}
            onCancel={() => setEditing(undefined)}
            onSaved={() => {
              setEditing(undefined);
              load();
            }}
          />
        </Modal>
      )}
    </>
  );
}
