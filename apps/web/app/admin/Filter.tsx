'use client';
import { useState } from 'react';
import { rpc } from '../../lib/supabase';

export function Filter() {
  const [term, setTerm] = useState('');
  const [severity, setSeverity] = useState('block');
  const [message, setMessage] = useState('');
  async function add(e: React.FormEvent) {
    e.preventDefault();
    try {
      await rpc('admin_add_filter_term', { p_term: term, p_severity: severity });
      setTerm('');
      setMessage('Added.');
    } catch (x) {
      setMessage((x as Error).message);
    }
  }
  return (
    <form className="card narrow" onSubmit={(e) => void add(e)}>
      <h2>Add a word or phrase</h2>
      <p className="muted">Applies to names, bios and messages. Any language; Latin terms match whole words.</p>
      <label>Term<input value={term} onChange={(e) => setTerm(e.target.value)} required /></label>
      <label>
        What happens
        <select value={severity} onChange={(e) => setSeverity(e.target.value)}>
          <option value="block">Refuse it</option>
          <option value="flag">Deliver and flag for review</option>
        </select>
      </label>
      {message && <p role="status">{message}</p>}
      <button>Add</button>
    </form>
  );
}
