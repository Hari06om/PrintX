import { Clock, MapPin } from 'lucide-react';
import { useNavigate } from 'react-router';
import library from '../../../assets/photos/library.webp';
import shop from '../../../assets/photos/shop.webp';
import { Accordion } from '../../../components/site/Accordion.jsx';
import { GreenCard } from '../../../components/site/GreenCard.jsx';
import { portraits } from '../../../components/site/portraits.js';
import { PortraitRing } from '../../../components/site/PortraitRing.jsx';
import { SectionHeading } from '../../../components/site/SectionHeading.jsx';
import { ArrowLink } from '../../../components/ui/ArrowLink.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { Input } from '../../../components/ui/Field.jsx';

const ROW = [11, 20, 4, 9, 18];

export function PeopleRow() {
  return (
    <section className="section">
      <div className="shell">
        <SectionHeading title="For everyone who prints on campus">
          Lab reports, lecture notes, posters and application forms, from any phone or laptop.
        </SectionHeading>
      </div>
      <div
        aria-hidden="true"
        className="mx-auto mt-12 flex max-w-[1440px] items-center justify-center gap-3 sm:gap-5 sm:px-10 lg:mt-20"
      >
        {ROW.map((n, i) => (
          <img
            key={n}
            src={portraits[n]}
            alt=""
            loading="lazy"
            width="245"
            height="499"
            className={
              i === 2
                ? 'z-10 aspect-[268/576] w-[34%] rounded-tile object-cover sm:w-[21%]'
                : 'aspect-[245/499] w-[28%] rounded-card object-cover max-sm:nth-[1]:hidden max-sm:nth-[5]:hidden sm:w-[19%] lg:rounded-[50px]'
            }
          />
        ))}
      </div>
    </section>
  );
}

const ROLES = [
  [
    'Student',
    'Order and follow',
    'Upload, track and collect your printouts.',
    'Anywhere',
    'Free account',
  ],
  [
    'Shopkeeper',
    'Print and hand over',
    'Work through one live queue at the counter.',
    'At the shop',
    'Account from the admin',
  ],
  [
    'Campus admin',
    'Set up the shops',
    'Add shops and the people who run them.',
    'On campus',
    'One dashboard',
  ],
];

export function RoleCards() {
  return (
    <section className="shell section">
      <SectionHeading title="One place for every role">
        Everybody sees the same order, each with the tools they need.
      </SectionHeading>
      <div className="mt-12 grid gap-5 lg:mt-25 lg:grid-cols-2">
        <ul className="grid gap-2.5">
          {ROLES.map(([role, title, text, place, detail]) => (
            <li key={role} className="rounded-card bg-surface p-7.5">
              <p className="font-serif text-section text-ink">{role}</p>
              <h3 className="text-title font-bold text-ink">{title}</h3>
              <p className="mt-1 text-muted">{text}</p>
              <p className="mt-2 flex flex-wrap gap-x-3 text-xs text-muted">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="size-4" aria-hidden="true" /> {place}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="size-4" aria-hidden="true" /> {detail}
                </span>
              </p>
            </li>
          ))}
        </ul>
        <img
          src={shop}
          alt=""
          loading="lazy"
          width="1024"
          height="1024"
          className="size-full max-h-145 rounded-card object-cover"
        />
      </div>
    </section>
  );
}

const NUMBERS = [
  ['4', 'Steps to follow live'],
  ['1', 'QR code to collect'],
  ['0', 'Files kept after the order ends'],
];

export function NumbersBand() {
  return (
    <section className="relative overflow-hidden bg-[#1b1a16] text-white">
      <img
        src={library}
        alt=""
        loading="lazy"
        className="absolute inset-0 size-full object-cover"
      />
      <span className="absolute inset-0 bg-linear-to-tr from-black/85 via-black/50 to-black/10" />
      <div className="relative shell grid items-end gap-10 py-20 lg:grid-cols-2 lg:gap-0 lg:py-50">
        <div className="max-w-[480px]">
          <h2>
            <span className="block font-serif text-hero leading-none lg:text-[100px]">
              Less waiting,
            </span>
            <span className="mt-4 block text-4xl leading-tight font-bold lg:text-display">
              more time for the things you came for
            </span>
          </h2>
          <p className="mt-4 text-white/90">
            You walk to the shop once, when your printout is ready.
          </p>
        </div>
        <ul className="grid gap-5 text-mint-ink sm:grid-cols-2">
          {NUMBERS.map(([value, label]) => (
            <li key={label} className="rounded-card bg-mint p-7.5 sm:first:col-start-2 lg:min-h-54">
              <span className="block font-serif text-[80px] leading-none lg:text-[100px]">
                {value}
              </span>
              <span className="mt-3 block">{label}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

const QUESTIONS = [
  [
    'Which files can I print?',
    'PDF, JPG and PNG files up to 10 MB. Save a Word file as a PDF first.',
  ],
  ['How do I pay?', 'At the shop counter when you collect. PrintX does not take payments online.'],
  ['Can I cancel an order?', 'Yes, until the shop starts printing. The file is then deleted.'],
  [
    'Who can see my file?',
    'Only the shop you choose. The file is deleted when the order is collected, cancelled, rejected or closed.',
  ],
  [
    'What if my phone has no battery at the counter?',
    'Tell the shopkeeper your token number. They can find the order without the QR code.',
  ],
  [
    'Is the waiting time exact?',
    'It is an estimate from the shop’s usual speed. Your place in the queue is exact.',
  ],
];

export function Questions() {
  return (
    <section id="faq" className="shell section grid gap-10 lg:grid-cols-[1fr_550px]">
      <SectionHeading align="left" title="Frequently asked questions" className="max-w-[420px]">
        Anything else? Ask at any PrintX shop counter.
      </SectionHeading>
      <Accordion name="questions" items={QUESTIONS} />
    </section>
  );
}

/** Takes the email along to the login page, where only the password is left to type. */
export function WelcomeBack() {
  const navigate = useNavigate();
  const submit = (e) => {
    e.preventDefault();
    navigate('/login', { state: { email: new FormData(e.target).get('email') } });
  };
  return (
    <section className="shell pb-16 lg:pb-50">
      <GreenCard>
        <h2 className="text-4xl leading-tight font-bold lg:text-display">Been here before?</h2>
        <p className="mt-4 mb-6 text-white/90">
          Log in to order again or to see how far your printout is.
        </p>
        <form onSubmit={submit} className="grid gap-2.5">
          <Input label="Email" type="email" name="email" autoComplete="email" required />
          <Button type="submit">Continue to log in</Button>
        </form>
      </GreenCard>
    </section>
  );
}

export function FinalCall() {
  return (
    <section className="relative overflow-hidden pt-52 pb-20 text-center sm:pt-60 lg:pt-160 lg:pb-50">
      <PortraitRing className="top-10 left-1/2 origin-top -translate-x-1/2 scale-40 sm:scale-50 lg:top-49 lg:scale-100" />
      <div className="relative shell">
        <h2 className="text-[40px] leading-[1.1] text-ink sm:text-hero">
          <span className="block font-bold">Ready to skip</span>
          <span className="block font-serif">the queue?</span>
        </h2>
        <p className="mx-auto mt-5 max-w-[720px] text-section text-muted">
          Create a student account and send your first file in a minute.
        </p>
        <ArrowLink to="/register" className="mt-5">
          Get started for free
        </ArrowLink>
      </div>
    </section>
  );
}
