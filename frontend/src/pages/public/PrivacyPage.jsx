import { Button } from '../../components/ui/Button.jsx';
import { saveConsent, useConsent } from '../../utils/consent.js';
import { BulletList, ContactLine, LegalPage, LegalSection } from './LegalPage.jsx';

export function PrivacyPage() {
  const counting = useConsent() === 'yes';
  return (
    <LegalPage
      title="Privacy policy"
      description="What PrintX stores about you and your files, who can see it, and when it is deleted."
      updated="25 December 2026"
      intro="PrintX keeps what it needs to print your order. It shows no adverts and does not sell your data."
    >
      <LegalSection title="What we store">
        <BulletList
          items={[
            'Your account: name, email and role. Your password is stored only as a one-way hash, so nobody can read it.',
            'Your orders: file name, page count, print options, price, token, payment status, and the time of each step.',
            'Your file, but only while the order is active.',
          ]}
        />
      </LegalSection>
      <LegalSection title="When your file is deleted">
        <p>
          We delete the file when the order is collected, cancelled, rejected or marked as not
          collected. If that fails, we try again later. The order details stay in your account as a
          record, including the file name.
        </p>
      </LegalSection>
      <LegalSection title="Who can see it">
        <BulletList
          items={[
            'The shop you choose sees your name, your order and your file. Other shops and students cannot.',
            'The campus admin manages shops and shopkeepers, and has no screen for student orders or files.',
            'Our hosting providers store the data for us: Render runs the site, MongoDB Atlas holds accounts and orders, and Cloudinary holds files.',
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
            'If you allow it, we count how often each kind of page is opened per day. The count holds no name, account, address or device.',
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
          memory for up to one hour. We do not save it in our database.
        </p>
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
