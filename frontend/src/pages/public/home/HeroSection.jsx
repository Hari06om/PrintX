import { PortraitCarousel } from '../../../components/site/PortraitCarousel.jsx';
import { ArrowLink } from '../../../components/ui/ArrowLink.jsx';

const POINTS = [
  ['Exact price first', 'PrintX counts your pages and shows the price before you order.'],
  ['Live place in the queue', 'Your token and your place update by themselves on your phone.'],
  ['Collect with a QR code', 'Show the code at the counter and pay there. Nothing to pay online.'],
];

export function HeroSection() {
  return (
    <section>
      <div className="relative z-10 shell pt-10 text-center lg:pt-25">
        <h1 className="text-[40px] leading-[1.1] text-ink sm:text-hero">
          <span className="block font-serif">Campus printing,</span>
          <span className="block font-bold">without the wait</span>
        </h1>
        <p className="mx-auto mt-5 max-w-[420px] text-lg text-muted sm:text-section sm:leading-[1.6]">
          Order from your phone and walk to the shop when your pages are ready.
        </p>
        <ArrowLink to="/register" className="mt-5">
          Create a student account
        </ArrowLink>
      </div>
      <PortraitCarousel className="mt-6 h-75 md:-mt-30 md:h-150" />
      <ul className="relative shell mt-8 grid max-w-[1115px] gap-8 text-center md:-mt-26 md:grid-cols-3 md:gap-0 md:divide-x md:divide-line">
        {POINTS.map(([title, text]) => (
          <li key={title} className="md:px-10 md:py-4">
            <h2 className="text-section font-bold text-ink">{title}</h2>
            <p className="mt-1 text-sm text-muted">{text}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
