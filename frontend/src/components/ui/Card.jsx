export function Card({ as: Tag = 'div', className = '', ...props }) {
  return (
    <Tag
      className={`rounded-card border border-line bg-surface p-4 lg:p-6 ${className}`}
      {...props}
    />
  );
}
