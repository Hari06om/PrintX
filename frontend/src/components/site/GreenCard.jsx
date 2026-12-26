import jacketMan from '../../assets/photos/man-jacket.webp';

/** The green card with the man in the jacket. The login page uses it too. */
export function GreenCard({ children }) {
  return (
    <div className="relative grid overflow-hidden rounded-card panel-green lg:min-h-129 lg:grid-cols-2">
      <div className="self-center p-6 sm:p-10 lg:p-15 lg:pr-0">{children}</div>
      <img
        src={jacketMan}
        alt=""
        loading="lazy"
        width="720"
        height="742"
        className="mx-auto mt-auto w-64 max-lg:hidden lg:w-[500px]"
      />
    </div>
  );
}
