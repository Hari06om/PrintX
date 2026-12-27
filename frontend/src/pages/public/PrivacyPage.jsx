import { Button } from '../../components/ui/Button.jsx';
import { saveConsent, useConsent } from '../../utils/consent.js';
import { BulletList, ContactLine, LegalPage, LegalSection } from './LegalPage.jsx';

// The sign-up check is on only in a build that has this key.
const BOT_CHECK = Boolean(import.meta.env.VITE_TURNSTILE_SITE_KEY);

export function PrivacyPage() {
  const counting = useConsent() === 'yes';
  return (
    <LegalPage
      title="Privacy policy"
      description="What PrintX stores about you and your files, who can see it, and when it is deleted."
      updated="26 December 2026"
      intro="PrintX keeps what it needs to print your order. It shows no adverts and does not sell your data."
    >
      <LegalSection title="What we store">
        <BulletList
          items={[
            'Your account: name, email and role. Your password is stored only as a one-way hash, so nobody can read it.',
            'If you register a shop: its name, location and prices, and your name, email and hashed password, until the campus admin decides. A declined request is deleted after 30 days.',
            'Your orders: file name, page count, print options, price, token, payment status, and the time of each step.',
            'If you pay online: the amount, the method, such as UPI or card, the transaction number and the result. Card, bank and UPI details are typed at Razorpay and never reach us.',
            'Your file, but only while the order is active.',
            'If the admin blocks your account: that it is blocked. Your past orders and payments stay as a record.',
          ]}
        />
      </LegalSection>
      <LegalSection title="When your file is deleted">
        <p>
          We delete the file when the order is collected, cancelled, rejected or marked as not
          collected. If that fails, we try again later. An order that nobody touches for several
          days may be closed automatically, and its file is deleted too. The order details stay in
          your account as a record, including the file name.
        </p>
      </LegalSection>
      <LegalSection title="Who can see it">
        <BulletList
          items={[
            'You can open and download your own file while the order is active.',
            'The shop you choose sees your name, your order and your file. Other shops and students cannot.',
            'The campus admin manages shops and accounts. They see your name, email, orders and payments, but not your files or file names.',
            'The server log notes which account opened or downloaded a file and when, without your name or the file name.',
            'Our hosting providers store the data for us: Render runs the site, MongoDB Atlas holds accounts and orders, and Cloudinary holds files.',
            'If you pay online, Razorpay takes the payment. It receives your name, email, the amount and what you type in its window. It is loaded only when you press the pay button.',
          ]}
        />
        <p>
          The shop opens your file on its own computer to print it, so do not upload anything you
          would not hand over at the counter.
        </p>
      </LegalSection>
      <LegalSection id="cookies" title="Cookies and visit counting">
        <BulletList
          items={[
            'One cookie, called “session”, keeps you logged in for up to 8 hours. PrintX cannot work without it.',
            'Your browser remembers two choices on your device: light or dark mode, and your answer about visit counting.',
            'If you allow it, we count per day how often each kind of page is opened, how often a sign-up button is clicked and how many sign-ups are completed. The counts hold no name, account, address or device.',
          ]}
        />
        <p role="status">
          Visit counting is <strong>{counting ? 'on' : 'off'}</strong> in this browser.
        </p>
        <Button
          variant="secondary"
          className="justify-self-start"
          onClick={() => saveConsent(counting ? 'no' : 'yes')}
        >
          {counting ? 'Turn off visit counting' : 'Allow visit counting'}
        </Button>
      </LegalSection>
      <LegalSection title="Protection against abuse">
        <p>
          To stop password guessing and automated sign-ups, the server keeps your network address in
          memory for up to two hours. We do not save it in our database.
        </p>
        {BOT_CHECK && (
          <p>
            Cloudflare Turnstile checks that a person is signing up. It loads when you start to use
            the sign-up form. Cloudflare then receives your network address and technical details of
            your browser and device, but not what you type in the form. See{' '}
            <a
              href="https://www.cloudflare.com/privacypolicy/"
              rel="noreferrer"
              className="font-medium text-link underline"
            >
              Cloudflare’s privacy policy
            </a>
            .
          </p>
        )}
      </LegalSection>
      <LegalSection title="Your choices and questions">
        <p>
          You can ask us for a copy of your data, a correction, or the deletion of your account.
        </p>
        <ContactLine />
      </LegalSection>
    </LegalPage>
  );
}
