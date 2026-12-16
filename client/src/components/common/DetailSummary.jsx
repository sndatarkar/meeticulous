import '../../styles/detail-summary.css';

export default function DetailSummary({ visible, title, badge, children }) {
  return (
    <div className={visible ? 'cd-slim is-on' : 'cd-slim'} aria-hidden={!visible || undefined}>
      <div className="app-container cd-slim-in">
        <span className="cd-slim-title">{title}</span>
        <span className="cd-slim-pill">{badge}</span>
        <span className="cd-slim-meta">{children}</span>
      </div>
    </div>
  );
}
