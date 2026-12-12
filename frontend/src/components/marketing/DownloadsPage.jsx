import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Download, Smartphone, Monitor, Globe, Check, ArrowRight } from 'lucide-react';
import MarketingShell from './MarketingShell';
import useInstallPrompt from '../../hooks/useInstallPrompt';
import { useAuth } from '../../contexts/AuthContext';
import { ANDROID_APP, APP_NAME } from '../../utils/appLinks';

const fade = {
  initial: { opacity: 0, y: 14 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] },
};

function Platform({ icon: Icon, name, blurb, action, steps, delay = 0 }) {
  return (
    <motion.section {...fade} transition={{ ...fade.transition, delay }} className="mk-card flex flex-col" aria-label={name}>
      <div className="mk-icon mb-4"><Icon className="h-5 w-5" /></div>
      <h2 className="text-[17px] font-semibold">{name}</h2>
      <p className="mk-muted mt-1 text-[14px] leading-relaxed">{blurb}</p>
      <div className="mt-5">{action}</div>
      {steps && (
        <ol className="mt-5 space-y-2.5 border-t pt-4 text-[13px]" style={{ borderColor: 'var(--g-line)' }}>
          {steps.map((s, i) => (
            <li key={s} className="flex gap-2.5">
              <span className="mk-step">{i + 1}</span>
              <span className="mk-muted leading-relaxed">{s}</span>
            </li>
          ))}
        </ol>
      )}
    </motion.section>
  );
}

export default function DownloadsPage() {
  const { user } = useAuth();
  const { canInstall, installed, install } = useInstallPrompt();

  return (
    <MarketingShell>
      <div className="mx-auto max-w-6xl px-4 pb-20 pt-12 sm:px-6 sm:pt-16">
        <motion.div {...fade} className="mx-auto mb-12 max-w-2xl text-center">
          <p className="mb-2 text-[12px] font-semibold uppercase tracking-[0.14em]" style={{ color: 'var(--g-accent)' }}>Downloads</p>
          <h1 className="font-display text-[34px] font-bold leading-tight tracking-tight sm:text-[44px]">Get {APP_NAME} everywhere</h1>
          <p className="mk-muted mt-3 text-[16px]">Use it in your browser, or install it for notifications and a native feel.</p>
        </motion.div>

        <div className="grid gap-4 md:grid-cols-3">
          <Platform
            icon={Smartphone}
            name="Android"
            delay={0.04}
            blurb="Download the Android package and install it on your phone."
            action={
              <a href={ANDROID_APP.url} download={ANDROID_APP.filename} rel="noopener noreferrer" className="mk-btn mk-btn-primary w-full justify-center">
                <Download className="h-4 w-4" /> Download for Android
              </a>
            }
            steps={[
              `Download ${ANDROID_APP.filename} and extract it.`,
              'Open the APK file inside. If asked, allow installs from this source.',
              'Tap Install, then open GatherUp and sign in.',
            ]}
          />

          <Platform
            icon={Monitor}
            name="Desktop & iOS"
            delay={0.08}
            blurb="Install the web app. It runs in its own window and stays up to date."
            action={
              installed ? (
                <div className="mk-btn mk-btn-glass w-full cursor-default justify-center"><Check className="h-4 w-4" /> Already installed</div>
              ) : canInstall ? (
                <button type="button" onClick={install} className="mk-btn mk-btn-primary w-full justify-center">
                  <Download className="h-4 w-4" /> Install app
                </button>
              ) : (
                <div className="mk-btn mk-btn-glass w-full cursor-default justify-center opacity-80">Use your browser menu</div>
              )
            }
            steps={[
              'Chrome or Edge: click the install icon in the address bar.',
              'Safari on iPhone: tap Share, then Add to Home Screen.',
              'Safari on Mac: File, then Add to Dock.',
            ]}
          />

          <Platform
            icon={Globe}
            name="Web"
            delay={0.12}
            blurb="No install needed. Open GatherUp in any modern browser."
            action={
              <Link to={user ? '/chat' : '/login'} className="mk-btn mk-btn-glass w-full justify-center">
                {user ? 'Open chat' : 'Open in browser'} <ArrowRight className="h-4 w-4" />
              </Link>
            }
            steps={['Works on desktop and mobile.', 'Guests can join without an account.']}
          />
        </div>

        <p className="mk-muted mx-auto mt-10 max-w-xl text-center text-[12.5px] leading-relaxed">
          Only install apps from sources you trust. By using {APP_NAME} you agree to the{' '}
          <Link to="/terms" className="mk-link-plain underline underline-offset-2">Terms</Link>.
        </p>
      </div>
    </MarketingShell>
  );
}
