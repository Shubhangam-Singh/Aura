'use client';
import { useState } from 'react';
import { useFeedback } from '../../lib/feedback';
import { rpc } from '../../lib/supabase';
import { Problem } from '../../lib/ui';

export function Filter() {
  const [term, setTerm] = useState('');
  const [severity, setSeverity] = useState('block');
  const [error, setError] = useState('');
  const { said } = useFeedback();
  async function add(e: React.FormEvent) {
    e.preventDefault();
    try {
      await rpc('admin_add_filter_term', { p_term: term, p_severity: severity });
      setTerm('');
      setError('');
      said(`Added: ${term}`);
    } catch (x) {
      setError((x as Error).message);
    }
  }
  return (
    <form className="card" style={{ maxWidth: 560 }} onSubmit={(e) => void add(e)}>
      <h2>Add a word or phrase</h2>
      <p className="muted">Applies to names, bios and messages. Any language works. Words in Latin letters match whole words only.</p>
      <label>Term<input value={term} onChange={(e) => setTerm(e.target.value)} required /></label>
      <label>
        What happens
        <select value={severity} onChange={(e) => setSeverity(e.target.value)}>
          <option value="block">Refuse it</option>
          <option value="flag">Deliver and flag for review</option>
        </select>
      </label>
      {error && <Problem>{error}</Problem>}
      <button>Add</button>
    </form>
  );
}
