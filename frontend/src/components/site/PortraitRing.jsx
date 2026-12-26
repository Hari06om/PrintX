import { portraits } from './portraits.js';

const PHOTOS = [...portraits.slice(12, 20), ...portraits.slice(4, 12)];

/** Sixteen photos on a slowly turning wheel. The page shows its upper half. */
export function PortraitRing({ className = '' }) {
  return (
    <div aria-hidden="true" className={`absolute size-[1614px] ${className}`}>
      <div className="size-full animate-ring">
        {PHOTOS.map((src, i) => (
          <img
            key={src}
            src={src}
            alt=""
            width="209"
            height="251"
            loading="lazy"
            className="absolute top-0 left-1/2 -ml-[104px] h-[251px] w-[209px] max-w-none origin-[50%_807px] rounded-card object-cover"
            style={{ transform: `rotate(${(360 / PHOTOS.length) * (i + 0.5)}deg)` }}
          />
        ))}
      </div>
    </div>
  );
}
