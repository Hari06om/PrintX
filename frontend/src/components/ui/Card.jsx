export function Card({ as: Tag = 'div', className = '', ...props }) {
  return <Tag className={`rounded-card panel p-5 sm:p-7.5 ${className}`} {...props} />;
}
