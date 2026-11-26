import { Link } from 'react-router-dom';

export function NotFound() {
  return (
    <div className="page-body no-cover">
      <h1 className="page-title">🧸 Hmm, nothing here</h1>
      <p className="muted">This page wandered off.</p>
      <Link to="/">← Back home</Link>
    </div>
  );
}
