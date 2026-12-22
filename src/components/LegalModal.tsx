import { X } from 'lucide-react';

export type LegalTab = 'privacy' | 'terms';

interface LegalModalProps {
  activeTab: LegalTab;
  onTabChange: (tab: LegalTab) => void;
  onClose: () => void;
}

const LAST_UPDATED = 'December 22, 2026';

export function LegalModal({ activeTab, onTabChange, onClose }: LegalModalProps) {
  return (
    <div
      className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(10, 12, 16, 0.78)' }}
      role="dialog"
      aria-modal="true"
      aria-label={activeTab === 'privacy' ? 'Privacy Policy' : 'Terms and Conditions'}
    >
      <div
        className="flex max-h-[86vh] w-full max-w-2xl flex-col overflow-hidden rounded-lg border border-white/14 text-zinc-200"
        style={{ backgroundColor: 'rgba(20, 22, 26, 0.97)' }}
      >
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-2 rounded bg-black/40 p-0.5">
            <button
              type="button"
              onClick={() => onTabChange('privacy')}
              className={`rounded px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                activeTab === 'privacy'
                  ? 'bg-amber-500 text-zinc-950'
                  : 'text-zinc-300 hover:text-white'
              }`}
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => onTabChange('terms')}
              className={`rounded px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                activeTab === 'terms'
                  ? 'bg-amber-500 text-zinc-950'
                  : 'text-zinc-300 hover:text-white'
              }`}
            >
              Terms &amp; Conditions
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close legal page"
            className="rounded p-1.5 text-zinc-400 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5 text-sm leading-relaxed text-zinc-300">
          <p className="text-xs text-zinc-400">Last updated: {LAST_UPDATED}</p>

          {activeTab === 'privacy' ? (
            <>
              <h2 className="font-display text-2xl font-bold text-white">Privacy Policy</h2>
              <p>
                <strong>Wreck House</strong> is a client-side 3D browser game designed to run
                locally in your web browser without user accounts, ads, or tracking services.
                Optional voluntary tips are handled externally on <strong>Buy Me a Coffee</strong>.
              </p>

              <section className="space-y-1.5">
                <h3 className="text-sm font-semibold text-white">1. Gameplay Data We Collect</h3>
                <p>
                  Wreck House itself does not collect, transmit, sell, or store any personal
                  information such as your name, email address, IP address, location, or gameplay
                  telemetry on external servers.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="text-sm font-semibold text-white">2. Local Browser Storage</h3>
                <p>
                  Wreck House saves only your game progress (best score, in-game money, unlocked
                  weapons, unlocked rooms, and selected room) and settings (graphics quality,
                  volume, mute, sensitivity, invert Y, screen shake, and touch controls) inside your
                  own browser&apos;s <code>localStorage</code> under{' '}
                  <code>wreck_house_save_v1</code> and <code>wreck_house_settings_v1</code>. You can
                  clear them anytime using <strong>Reset save</strong> in the Shop,{' '}
                  <strong>Defaults</strong> in Settings, or your browser settings.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="text-sm font-semibold text-white">
                  3. Voluntary Tips &amp; Payments (Buy Me a Coffee)
                </h3>
                <p>
                  Clicking the optional <strong>Buy Me a Coffee</strong> button opens{' '}
                  <a
                    href="https://buymeacoffee.com/sancodev"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-amber-400 underline underline-offset-2 hover:text-amber-300"
                  >
                    buymeacoffee.com/sancodev
                  </a>
                  . Payments there are processed externally by <strong>Buy Me a Coffee</strong> and{' '}
                  <strong>Stripe</strong>, which may collect details such as your name, email
                  address, optional message, billing details, and payment metadata under{' '}
                  <a
                    href="https://www.buymeacoffee.com/privacy-policy"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-amber-400 underline underline-offset-2 hover:text-amber-300"
                  >
                    Buy Me a Coffee&apos;s Privacy Policy
                  </a>{' '}
                  and{' '}
                  <a
                    href="https://stripe.com/privacy"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-amber-400 underline underline-offset-2 hover:text-amber-300"
                  >
                    Stripe&apos;s Privacy Policy
                  </a>
                  . Wreck House never receives, stores, or accesses your card number, CVV, or bank
                  credentials.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="text-sm font-semibold text-white">
                  4. Cookies &amp; Third-Party Hosting
                </h3>
                <p>
                  This app does not set advertising or analytics tracking cookies. Third-party hosts
                  (such as GitHub Pages) may process standard technical access logs under their own
                  privacy policies. Buy Me a Coffee and Stripe may set essential cookies only if you
                  visit that external page.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="text-sm font-semibold text-white">5. Children&apos;s Privacy</h3>
                <p>
                  Because Wreck House collects no personal data from gameplay, it does not knowingly
                  gather information from children. Optional tips on Buy Me a Coffee should only be
                  made by individuals legally allowed to authorize payments in their jurisdiction
                  (or with a parent or guardian&apos;s permission).
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="text-sm font-semibold text-white">6. Changes &amp; Contact</h3>
                <p>
                  Updates to this policy will be posted in this repository and inside the app. For
                  questions, please open an issue in the project&apos;s GitHub repository. For
                  payment or receipt questions, please contact Buy Me a Coffee support.
                </p>
              </section>
            </>
          ) : (
            <>
              <h2 className="font-display text-2xl font-bold text-white">
                Terms &amp; Conditions
              </h2>
              <p>
                By accessing or playing <strong>Wreck House</strong>, you agree to the following
                terms for this browser-based entertainment project.
              </p>

              <section className="space-y-1.5">
                <h3 className="text-sm font-semibold text-white">1. Entertainment Use Only</h3>
                <p>
                  Wreck House is a fictional 3D physics sandbox featuring virtual props and test
                  dummies for entertainment and stress relief. It does not encourage real-world
                  property damage or harm.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="text-sm font-semibold text-white">
                  2. No Real-Money Value for In-Game Items
                </h3>
                <p>
                  In-game scores, money, weapons, and rooms have no real-world monetary value and
                  are stored locally in your browser. Clearing browser data or resetting your save
                  will permanently remove them.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="text-sm font-semibold text-white">
                  3. Voluntary Support / Buy Me a Coffee
                </h3>
                <p>
                  Wreck House is free to play. Optional <strong>Buy Me a Coffee</strong> tips open{' '}
                  <a
                    href="https://buymeacoffee.com/sancodev"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-amber-400 underline underline-offset-2 hover:text-amber-300"
                  >
                    buymeacoffee.com/sancodev
                  </a>
                  , where payments are processed externally via <strong>Stripe</strong> under{' '}
                  <a
                    href="https://www.buymeacoffee.com/terms"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-amber-400 underline underline-offset-2 hover:text-amber-300"
                  >
                    Buy Me a Coffee&apos;s Terms of Use
                  </a>
                  . Tips are voluntary contributions to support development and hosting, do not
                  unlock in-game items or subscriptions, and are not tax-deductible charitable
                  donations.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="text-sm font-semibold text-white">
                  4. Refund &amp; Cancellation Policy
                </h3>
                <p>
                  Because optional tips are voluntary digital contributions, completed payments are
                  generally non-refundable once processed. Failed payments that were debited are
                  typically auto-reversed by your bank or the payment processor within 5&ndash;7
                  business days. For accidental or duplicate charges, reach out within 7 days with
                  your payment receipt (or contact Buy Me a Coffee support) for review.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="text-sm font-semibold text-white">5. Provided &ldquo;As Is&rdquo;</h3>
                <p>
                  The software is provided &ldquo;as is&rdquo;, without warranty of any kind,
                  express or implied, including performance on specific browsers or hardware. To the
                  maximum extent permitted by law, the author is not liable for any damages arising
                  from use of the app or third-party payment services.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="text-sm font-semibold text-white">6. Source Code &amp; Assets</h3>
                <p>
                  All 3D models, textures, and sound effects are generated procedurally in code.
                  If you fork or redistribute this repository on GitHub, retain the project&apos;s
                  license notice and avoid misrepresenting ownership of third-party libraries
                  (Three.js, Rapier, React, Lucide).
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="text-sm font-semibold text-white">7. Changes &amp; Contact</h3>
                <p>
                  These terms may be updated as features are added. Continued use of the app after
                  updates constitutes acceptance of the revised terms. For questions or duplicate
                  charge reviews, please open an issue in the project&apos;s GitHub repository.
                </p>
              </section>
            </>
          )}
        </div>

        <div className="flex justify-end border-t border-white/10 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md bg-amber-500 px-4 py-1.5 text-xs font-semibold text-zinc-950 transition-colors hover:bg-amber-400 cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
