/** The light green card. `label` is a small serif line, `bar` the line above the title. */
export function MintCard({ as: Tag = 'li', label, title, bar = false, children }) {
  return (
    <Tag className="rounded-tile bg-mint p-7.5 text-mint-ink">
      {bar && <span aria-hidden="true" className="mb-7.5 block h-1.25 rounded-full bg-mint-bar" />}
      {label && <p className="mb-1 font-serif text-section">{label}</p>}
      <h3 className="mb-2 text-title leading-tight font-bold">{title}</h3>
      <p>{children}</p>
    </Tag>
  );
}
