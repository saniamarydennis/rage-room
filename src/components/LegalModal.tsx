import { X } from 'lucide-react';

export type LegalTab = 'privacy' | 'terms';

interface LegalModalProps {
  activeTab: LegalTab;
  onTabChange: (tab: LegalTab) => void;
  onClose: () => void;
}

const LAST_UPDATED = 'December 21, 2026';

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
              </p>

              <section className="space-y-1.5">
                <h3 className="text-sm font-semibold text-white">1. Data We Collect</h3>
                <p>
                  We do not collect, transmit, sell, or store any personal information such as your
                  name, email address, IP address, location, or gameplay telemetry on external
                  servers.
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
                <h3 className="text-sm font-semibold text-white">3. Cookies &amp; Third Parties</h3>
                <p>
                  This app does not set tracking cookies or embed analytics, advertising networks,
                  or social media trackers. If hosted on a platform such as GitHub Pages, that host
                  may process standard technical access logs under its own privacy policy.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="text-sm font-semibold text-white">4. Children&apos;s Privacy</h3>
                <p>
                  Because Wreck House collects no personal data, it does not knowingly gather
                  information from children or any other users.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="text-sm font-semibold text-white">5. Changes &amp; Contact</h3>
                <p>
                  Updates to this policy will be posted in this repository and inside the app. For
                  questions, please open an issue in the project&apos;s GitHub repository.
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
                simple terms for this browser-based entertainment project.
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
                <h3 className="text-sm font-semibold text-white">2. No Real-Money Value</h3>
                <p>
                  In-game scores, money, weapons, and rooms have no real-world monetary value and
                  are stored locally in your browser. Clearing browser data or resetting your save
                  will permanently remove them.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="text-sm font-semibold text-white">3. Provided &ldquo;As Is&rdquo;</h3>
                <p>
                  The software is provided &ldquo;as is&rdquo;, without warranty of any kind,
                  express or implied, including performance on specific browsers or hardware. To the
                  maximum extent permitted by law, the author is not liable for any damages arising
                  from use of the app.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="text-sm font-semibold text-white">4. Source Code &amp; Assets</h3>
                <p>
                  All 3D models, textures, and sound effects are generated procedurally in code.
                  If you fork or redistribute this repository on GitHub, retain the project&apos;s
                  license notice and avoid misrepresenting ownership of third-party libraries
                  (Three.js, Rapier, React, Lucide).
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="text-sm font-semibold text-white">5. Changes to These Terms</h3>
                <p>
                  These terms may be updated as features are added. Continued use of the app after
                  updates constitutes acceptance of the revised terms.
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
