import React, { useMemo, useState } from 'react';
import { Check, Plus, Trash2 } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { NewPackingInput, PackingCategory, PackingItem, Trip, TripMember } from '../types';

interface PackingTabProps {
  user: User;
  trip: Trip;
  members: TripMember[];
  items: PackingItem[];
  onAddItem: (input: NewPackingInput) => Promise<void>;
  onToggleItem: (item: PackingItem) => Promise<void>;
  onDeleteItem: (itemId: string) => Promise<void>;
}

const CATEGORIES: { value: PackingCategory; label: string }[] = [
  { value: 'essentials', label: 'Essentials' },
  { value: 'shared', label: 'Shared Gear' },
  { value: 'clothing', label: 'Clothing' },
  { value: 'gear', label: 'Tech & Gear' },
  { value: 'toiletries', label: 'Toiletries' },
  { value: 'food', label: 'Snacks & Drinks' },
  { value: 'other', label: 'Other' },
];

export const PackingTab: React.FC<PackingTabProps> = ({
  user,
  trip,
  members,
  items,
  onAddItem,
  onToggleItem,
  onDeleteItem,
}) => {
  const [name, setName] = useState('');
  const [category, setCategory] = useState<PackingCategory>('essentials');
  const [quantity, setQuantity] = useState(1);
  const [assignedToUid, setAssignedToUid] = useState('');
  const [filterCat, setFilterCat] = useState<PackingCategory | 'all'>('all');
  const [saving, setSaving] = useState(false);

  const packedCount = items.filter((i) => i.packed).length;
  const pct = items.length > 0 ? Math.round((packedCount / items.length) * 100) : 0;

  const filteredItems = useMemo(() => {
    if (filterCat === 'all') return items;
    return items.filter((i) => i.category === filterCat);
  }, [items, filterCat]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    const assignedMember = members.find((m) => m.uid === assignedToUid);
    try {
      await onAddItem({
        name: name.trim(),
        category,
        quantity: Math.max(1, Math.min(999, Math.round(quantity || 1))),
        assignedToUid: assignedMember?.uid ?? '',
        assignedToName: assignedMember?.displayName ?? '',
      });
      setName('');
      setQuantity(1);
    } finally {
      setSaving(false);
    }
  };

  const isOwner = trip.ownerId === user.uid;

  return (
    <div className="tab-grid">
      <div>
        <div className="progress-wrap">
          <div className="progress-header">
            <span>Packing progress</span>
            <span className="mono">
              {packedCount} / {items.length} packed ({pct}%)
            </span>
          </div>
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${pct}%` }} />
          </div>
        </div>

        <div className="filter-row">
          <button
            id="packing-filter-all"
            type="button"
            className={`day-pill ${filterCat === 'all' ? 'active' : ''}`}
            onClick={() => setFilterCat('all')}
          >
            All ({items.length})
          </button>
          {CATEGORIES.map((c) => {
            const count = items.filter((i) => i.category === c.value).length;
            if (count === 0) return null;
            return (
              <button
                key={c.value}
                id={`packing-filter-${c.value}`}
                type="button"
                className={`day-pill ${filterCat === c.value ? 'active' : ''}`}
                onClick={() => setFilterCat(c.value)}
              >
                {c.label} ({count})
              </button>
            );
          })}
        </div>

        {filteredItems.length === 0 ? (
          <div className="empty-state">
            <h3>{items.length === 0 ? 'Shared packing list is empty' : 'No items in this category'}</h3>
            <p>Add passports, chargers, sunscreen, or shared group gear so nothing gets left behind.</p>
          </div>
        ) : (
          filteredItems.map((item) => {
            const canDelete = isOwner || item.createdBy === user.uid;
            return (
              <div key={item.id} className={`packing-row ${item.packed ? 'packed' : ''}`}>
                <div className="packing-left">
                  <button
                    id={`toggle-pack-${item.id}`}
                    type="button"
                    className={`check-btn ${item.packed ? 'checked' : ''}`}
                    onClick={() => onToggleItem(item)}
                    aria-label={item.packed ? `Uncheck ${item.name}` : `Check off ${item.name}`}
                  >
                    {item.packed && <Check size={14} strokeWidth={3} />}
                  </button>
                  <div style={{ minWidth: 0 }}>
                    <div className="packing-name">
                      {item.name}
                      {item.quantity > 1 && (
                        <span className="mono" style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', marginLeft: 6 }}>
                          ×{item.quantity}
                        </span>
                      )}
                    </div>
                    <div className="packing-sub">
                      <span className="chip">{CATEGORIES.find((c) => c.value === item.category)?.label ?? item.category}</span>
                      {item.assignedToName && <span>Assigned: {item.assignedToName}</span>}
                      {item.packed && item.packedByName && <span>Packed by {item.packedByName}</span>}
                    </div>
                  </div>
                </div>
                {canDelete && (
                  <button
                    id={`delete-pack-${item.id}`}
                    type="button"
                    className="btn btn-ghost btn-icon"
                    onClick={() => onDeleteItem(item.id)}
                    aria-label={`Delete ${item.name}`}
                  >
                    <Trash2 size={15} />
                  </button>
                )}
              </div>
            );
          })
        )}
      </div>

      <aside className="card card-compact">
        <h3 style={{ fontSize: '1.2rem', marginBottom: 14 }}>Add packing item</h3>
        <form className="form-grid" onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="pack-name">Item name</label>
            <input
              id="pack-name"
              type="text"
              maxLength={120}
              placeholder="Universal power adapter"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          <div className="form-row-2">
            <div className="field">
              <label htmlFor="pack-category">Category</label>
              <select
                id="pack-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as PackingCategory)}
              >
                {CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="pack-qty">Quantity</label>
              <input
                id="pack-qty"
                type="number"
                min="1"
                max="999"
                value={quantity}
                onChange={(e) => setQuantity(Number(e.target.value))}
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="pack-assignee">Assign to (optional)</label>
            <select
              id="pack-assignee"
              value={assignedToUid}
              onChange={(e) => setAssignedToUid(e.target.value)}
            >
              <option value="">Anyone / Unassigned</option>
              {members.map((m) => (
                <option key={m.uid} value={m.uid}>
                  {m.displayName}
                </option>
              ))}
            </select>
          </div>

          <button
            id="add-pack-btn"
            type="submit"
            className="btn btn-primary"
            disabled={saving}
          >
            <Plus size={15} />
            <span>{saving ? 'Adding…' : 'Add Item'}</span>
          </button>
        </form>
      </aside>
    </div>
  );
};
