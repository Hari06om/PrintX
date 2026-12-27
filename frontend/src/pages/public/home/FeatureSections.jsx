import { Link } from 'react-router';
import handPhone from '../../../assets/photos/hand-phone.webp';
import highFive from '../../../assets/photos/high-five.webp';
import lounge from '../../../assets/photos/lounge.webp';
import shirtMan from '../../../assets/photos/man-white-shirt.webp';
import phone from '../../../assets/photos/phone.webp';
import relaxed from '../../../assets/photos/relaxed.webp';
import orangeWoman from '../../../assets/photos/woman-orange.webp';
import pinkWoman from '../../../assets/photos/woman-pink.webp';
import { MintCard } from '../../../components/site/MintCard.jsx';
import { SectionHeading } from '../../../components/site/SectionHeading.jsx';
import { buttonClass } from '../../../components/ui/styles.js';

const tile = 'relative flex flex-col justify-end overflow-hidden rounded-card p-7.5';
const cover = 'absolute inset-0 size-full object-cover';
const shade = 'absolute inset-0 bg-linear-to-b from-transparent from-40% to-black/75';

function TileText({ title, children, className = '' }) {
  return (
    <div className={`relative ${className}`}>
      <h3 className="mb-2 text-heading font-bold">{title}</h3>
      <p>{children}</p>
    </div>
  );
}

export function FeatureTiles() {
  return (
    <section id="features" className="shell section">
      <SectionHeading title="Everything you need to print on campus">
        Send the file, choose how it is printed, and follow it until it is in your hands.
      </SectionHeading>
      <div className="mt-12 grid gap-5 md:grid-cols-3 lg:mt-25 lg:auto-rows-[400px]">
        <div className={`${tile} min-h-80 text-white md:col-span-2`}>
          <img src={highFive} alt="" loading="lazy" className={cover} />
          <span className={shade} />
          <TileText title="No standing in line" className="max-w-sm">
            Every order gets a token. Wait in the library, in class or in the canteen.
          </TileText>
        </div>
        <div className={`${tile} min-h-70 bg-surface text-ink`}>
          <TileText title="See the price first">
            Pages × copies × the shop’s rate, shown before you place the order.
          </TileText>
        </div>
        <div className={`${tile} min-h-70 bg-tan text-black`}>
          <TileText title="Print it your way">
            Black and white or colour, one side or both, from 1 to 50 copies.
          </TileText>
        </div>
        <div className={`${tile} bg-green pt-80 text-white sm:min-h-100 sm:pt-7.5 md:col-span-2`}>
          <img
            src={orangeWoman}
            alt=""
            loading="lazy"
            className="absolute top-7.5 right-1/2 h-70 translate-x-1/2 sm:top-auto sm:right-7.5 sm:bottom-0 sm:h-93 sm:translate-x-0"
          />
          <TileText title="Know when it is ready" className="sm:max-w-3/5 lg:max-w-90">
            The status changes on your screen the moment the shop marks your order ready.
          </TileText>
        </div>
      </div>
    </section>
  );
}

function Fact({ value, children }) {
  return (
    <p className="relative">
      <span className="block font-serif text-hero">{value}</span>
      {children}
    </p>
  );
}

export function FactTiles() {
  return (
    <section className="shell section">
      <SectionHeading title="Clear limits, no surprises">
        The same simple rules in every shop, so you know what to expect before you upload.
      </SectionHeading>
      <div className="mt-12 grid gap-5 sm:grid-cols-2 md:grid-cols-3 lg:mt-25">
        <div className={`${tile} min-h-100 bg-surface text-ink lg:min-h-125`}>
          <img
            src={phone}
            alt=""
            loading="lazy"
            className="absolute top-15 left-[38%] h-121 max-w-none"
          />
          <Fact value="10 MB">
            Largest file:
            <br />
            PDF, JPG or PNG
          </Fact>
        </div>
        <div className={`${tile} min-h-100 text-white lg:min-h-125`}>
          <img src={relaxed} alt="" loading="lazy" className={cover} />
          <span className={shade} />
          <Fact value="1 to 50">Copies in one order</Fact>
        </div>
        <div className={`${tile} min-h-100 bg-tan text-black sm:max-md:col-span-2 lg:min-h-125`}>
          <img
            src={shirtMan}
            alt=""
            loading="lazy"
            className="absolute right-0 bottom-0 h-11/12 max-w-none translate-x-1/5"
          />
          <Fact value="3">Active orders</Fact>
        </div>
      </div>
    </section>
  );
}

const STEPS = [
  ['First', 'Upload your file', 'Choose a shop, add your PDF or photo and pick the print options.'],
  ['Then', 'Follow the queue', 'See your token, your place and the estimated wait on your phone.'],
  [
    'Finally',
    'Collect your prints',
    'Come when it says Ready, show the QR code, and pay at the counter if you have not paid yet.',
  ],
];

export function StepsBand() {
  return (
    <section id="how" className="shell section">
      <h2 className="sr-only">How it works</h2>
      <div className="relative flex flex-col justify-end overflow-hidden rounded-card p-4 pt-60 sm:p-10 sm:pt-80 lg:min-h-175 lg:rounded-[40px] lg:p-15">
        <img src={lounge} alt="" loading="lazy" className={cover} />
        <ol className="relative grid gap-4 md:grid-cols-3 md:gap-5">
          {STEPS.map(([label, title, text]) => (
            <MintCard key={title} label={label} title={title}>
              {text}
            </MintCard>
          ))}
        </ol>
      </div>
    </section>
  );
}

const LEFT = [
  ['Every campus shop', 'Compare prices, waiting orders and which shops are open.'],
  ['PDFs and photos', 'Pages are counted for you, and a damaged file is noticed at once.'],
  ['Change your mind', 'Cancel for free until the shop starts printing.'],
];
const RIGHT = [
  ['Private files', 'Only your shop can open the file. It is deleted when the order ends.'],
  ['Live updates', 'The queue moves on your screen without reloading the page.'],
  ['Digital receipts', 'Every order has a receipt you can print or download as a PDF.'],
];

export function DetailColumns() {
  const column = (items, className) => (
    <ul className={`grid content-start gap-8 lg:gap-13 lg:pt-19 ${className}`}>
      {items.map(([title, text]) => (
        <li key={title}>
          <h3 className="mb-1 font-serif text-heading text-ink">{title}</h3>
          <p className="text-muted">{text}</p>
        </li>
      ))}
    </ul>
  );
  return (
    <section className="shell pt-16 lg:pt-25">
      <SectionHeading title="Made for the minutes between classes">
        Small things that save you a walk, a wait or a wasted print.
      </SectionHeading>
      <div className="mt-10 grid gap-10 text-center lg:mt-2 lg:grid-cols-[325px_1fr_325px] lg:gap-12">
        {column(LEFT, 'lg:text-right')}
        {column(RIGHT, 'lg:order-3 lg:text-left')}
        <img
          src={pinkWoman}
          alt=""
          loading="lazy"
          width="623"
          height="1024"
          className="mx-auto h-110 w-auto max-w-none lg:order-2 lg:h-185"
        />
      </div>
    </section>
  );
}

const SHOP = [
  ['One live queue', 'New orders appear by themselves, in the order they came in.'],
  ['Your own prices', 'Set the rates, the waiting limit and whether you print colour.'],
  ['No USB sticks', 'Open the file from the order. The options and copies are next to it.'],
  ['Safe handover', 'Scan the QR code, take the payment and confirm it in one step.'],
];

export function ShopSection() {
  return (
    <section id="shops" className="relative overflow-hidden bg-green text-white">
      <div className="shell grid gap-10 pt-16 lg:min-h-280 lg:grid-cols-2 lg:gap-0 lg:py-50">
        <div className="lg:col-start-2">
          <h2 className="text-4xl leading-tight font-bold text-balance lg:text-display">
            Built for the shop counter too
          </h2>
          <p className="mt-4 text-white/90">
            Shopkeepers get a clear queue instead of a crowd, on a computer, tablet or phone.
          </p>
          <ul className="mt-8 grid gap-5 sm:grid-cols-2">
            {SHOP.map(([title, text]) => (
              <MintCard key={title} title={title} bar>
                {text}
              </MintCard>
            ))}
          </ul>
          <Link to="/register/shop" className={buttonClass('secondary', 'mt-8')}>
            Register your shop
          </Link>
        </div>
        <img
          src={handPhone}
          alt=""
          loading="lazy"
          width="683"
          height="1024"
          className="-ml-5 h-auto w-80 max-w-none sm:w-100 lg:absolute lg:bottom-0 lg:left-0 lg:ml-0 lg:w-[min(45vw,649px)]"
        />
      </div>
    </section>
  );
}
