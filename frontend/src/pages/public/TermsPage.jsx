import { Link } from 'react-router';
import { BulletList, ContactLine, LegalPage, LegalSection } from './LegalPage.jsx';

export function TermsPage() {
  return (
    <LegalPage
      title="Terms and conditions"
      description="The rules for ordering printouts with PrintX: accounts, files, prices, cancelling and collecting."
      updated="26 December 2026"
      intro="PrintX passes your print order to a campus shop. The shop prints it. You pay at its counter, or online where that is offered. By creating an account you agree to these terms."
    >
      <LegalSection title="Your account">
        <BulletList
          items={[
            'Use your own name and email, and keep your password to yourself.',
            'You are responsible for orders placed from your account.',
            'You can have up to 3 active orders at a time.',
          ]}
        />
      </LegalSection>
      <LegalSection title="Your files">
        <BulletList
          items={[
            'Upload only files you are allowed to copy and print. They stay yours.',
            'Do not upload anything illegal or harmful, or another person’s private documents without permission.',
            'A shop may reject a file it cannot or should not print, and gives you the reason.',
          ]}
        />
      </LegalSection>
      <LegalSection title="Price and payment">
        <BulletList
          items={[
            'The price is pages × copies × the shop’s rate. It is fixed when you place the order, even if the rate changes later.',
            'You pay the shop at the counter. If your order page offers it, you can pay online through Razorpay instead.',
            'If an order you paid online is cancelled or rejected, the full amount is sent back the way you paid.',
            'Ask the shop about misprints.',
          ]}
        />
      </LegalSection>
      <LegalSection title="Cancelling and collecting">
        <BulletList
          items={[
            'You can cancel until the shop starts printing.',
            'Collect your order when it says Ready, and show the QR code or token only at the counter.',
            'The shop may close an order that nobody collects. Its file is then deleted.',
            'An order that nobody touches for several days may be closed automatically.',
          ]}
        />
      </LegalSection>
      <LegalSection title="What we cannot promise">
        <p>
          Waiting times are estimates, and the site can be unavailable. Keep your own copy of every
          file, and allow extra time before a deadline.
        </p>
      </LegalSection>
      <LegalSection title="Misuse and changes">
        <p>
          We may close accounts that break these terms or disturb the service. If the terms change,
          we update the date at the top of this page.
        </p>
      </LegalSection>
      <LegalSection title="Privacy and questions">
        <p>
          The{' '}
          <Link to="/privacy" className="font-medium text-link underline">
            privacy policy
          </Link>{' '}
          explains what we store.
        </p>
        <ContactLine />
      </LegalSection>
    </LegalPage>
  );
}
