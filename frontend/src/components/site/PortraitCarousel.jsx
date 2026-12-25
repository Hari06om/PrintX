import { portraits } from './portraits.js';

const PHOTOS = portraits.slice(0, 12);
const RADIUS = 560;

/** Twelve photos on the inside of a slowly turning cylinder. Decoration, so hidden from readers. */
export function PortraitCarousel({ className = '' }) {
  return (
    <div
      aria-hidden="true"
      className={`relative overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_12%,#000_88%,transparent)] ${className}`}
    >
      <div
        className="absolute inset-0 animate-carousel transform-3d"
        style={{ transform: 'perspective(600px)' }} // for people who turned animations off
      >
        {PHOTOS.map((src, i) => (
          <img
            key={src}
            src={src}
            alt=""
            fetchPriority={i < 2 || i > 9 ? 'high' : 'low'} // the others start out of sight
            width="280"
            height="400"
            className="absolute top-1/2 left-1/2 -mt-50 -ml-35 h-100 w-70 max-w-none rounded-tile object-cover backface-hidden"
            style={{
              transform: `rotateY(${(360 / PHOTOS.length) * (i + 0.5)}deg) translateZ(-${RADIUS}px)`,
            }}
          />
        ))}
      </div>
    </div>
  );
}
