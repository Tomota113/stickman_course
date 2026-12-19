import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Copy, Download, ExternalLink, Package, Smartphone, WifiOff, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [tab, setTab] = useState<'apk' | 'install'>('apk');
  const [copied, setCopied] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked in restricted iframe
    }
  };

  return (
    <>
      <button
        type="button"
        data-testid="pwa-install-btn"
        onClick={() => setShowGuide(true)}
        className="ink-btn bg-[#FAF7F0] hover:bg-[#EAE5DA] text-[#141418] font-display font-bold text-xs sm:text-sm px-3.5 py-2.5 rounded-md flex items-center gap-2 whitespace-nowrap cursor-pointer"
      >
        <Smartphone className="w-4 h-4 text-[#E11D48] shrink-0" />
        <span>App Android / APK</span>
      </button>

      {showGuide &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#141418]/60 p-4 pointer-events-auto"
            onClick={() => setShowGuide(false)}
          >
          <div
            className="ink-card w-full max-w-md rounded-lg p-5 flex flex-col gap-3.5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-display font-extrabold text-lg text-[#141418] leading-tight">
                  Stick Rush sur Android (.APK)
                </h3>
                <p className="text-xs font-medium text-[#57534E] mt-0.5">
                  Manifeste PWA, icônes Android & mode hors-ligne déjà prêts.
                </p>
              </div>
              <button
                type="button"
                aria-label="Fermer le guide d'installation"
                onClick={() => setShowGuide(false)}
                className="w-8 h-8 rounded-md border-2 border-[#141418] bg-[#EAE5DA] flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Tab Switcher: Generate Real .APK vs Instant Chrome Install */}
            <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#EAE5DA] border-2 border-[#141418] rounded-md">
              <button
                type="button"
                onClick={() => setTab('apk')}
                className={`py-1.5 px-2 text-xs font-bold rounded flex items-center justify-center gap-1.5 cursor-pointer ${
                  tab === 'apk' ? 'bg-[#141418] text-[#FAF7F0]' : 'text-[#141418]'
                }`}
              >
                <Package className="w-3.5 h-3.5" />
                <span>Créer le .APK</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('install')}
                className={`py-1.5 px-2 text-xs font-bold rounded flex items-center justify-center gap-1.5 cursor-pointer ${
                  tab === 'install' ? 'bg-[#E11D48] text-[#FAF7F0]' : 'text-[#141418]'
                }`}
              >
                <Download className="w-3.5 h-3.5" />
                <span>Install 1 clic</span>
              </button>
            </div>

            {tab === 'apk' ? (
              <div className="flex flex-col gap-2.5 text-sm text-[#141418]">
                <p className="text-xs font-semibold text-[#57534E] leading-relaxed">
                  Cet espace web ne peut pas compiler un fichier binaire <strong>.apk</strong> directement, mais le jeu est déjà configuré pour être empaqueté en vrai <strong>.APK Android</strong> en 1 minute :
                </p>
                <ol className="space-y-2 list-decimal pl-5 font-medium text-xs sm:text-sm">
                  <li>
                    Clique sur <strong>Copier le lien</strong> ci-dessous.
                  </li>
                  <li>
                    Ouvre <strong>PWABuilder.com</strong> et colle le lien du jeu.
                  </li>
                  <li>
                    Clique sur <strong>Package For Stores → Android</strong> pour télécharger ton fichier <strong>.apk</strong> signable et installable sur téléphone.
                  </li>
                </ol>
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleCopyUrl}
                    className="ink-btn flex-1 bg-[#141418] text-[#FAF7F0] font-display font-bold text-xs py-2.5 px-3 rounded-md flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {copied ? <Check className="w-4 h-4 text-[#4ADE80]" /> : <Copy className="w-4 h-4" />}
                    <span>{copied ? 'Lien copié !' : 'Copier le lien'}</span>
                  </button>
                  <a
                    href="https://www.pwabuilder.com/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ink-btn bg-[#E11D48] text-[#FAF7F0] font-display font-bold text-xs py-2.5 px-3.5 rounded-md flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <span>PWABuilder</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-2.5">
                {isInstallable && (
                  <button
                    type="button"
                    onClick={async () => {
                      await install();
                      setShowGuide(false);
                    }}
                    className="ink-btn w-full bg-[#E11D48] text-[#FAF7F0] font-display font-extrabold text-sm py-2.5 px-4 rounded-md flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>Installer maintenant sur Android</span>
                  </button>
                )}
                {isIOS ? (
                  <ol className="text-xs sm:text-sm text-[#141418] space-y-2 list-decimal pl-5 font-medium">
                    <li>
                      Ouvre ce lien dans <strong>Safari</strong> sur ton iPhone.
                    </li>
                    <li>
                      Appuie sur <strong>Partager</strong> puis <strong>Sur l’écran d’accueil</strong>.
                    </li>
                  </ol>
                ) : (
                  <ol className="text-xs sm:text-sm text-[#141418] space-y-2 list-decimal pl-5 font-medium">
                    <li>
                      Ouvre l’adresse du jeu dans <strong>Google Chrome</strong> sur Android.
                    </li>
                    <li>
                      Appuie sur le menu <strong>⋮</strong> en haut à droite.
                    </li>
                    <li>
                      Choisis <strong>Installer l’application</strong> pour l’avoir en plein écran comme une vraie app.
                    </li>
                  </ol>
                )}
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleCopyUrl}
                    className="ink-btn flex-1 bg-[#141418] text-[#FAF7F0] font-display font-bold text-xs py-2.5 px-3 rounded-md flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {copied ? <Check className="w-4 h-4 text-[#4ADE80]" /> : <Copy className="w-4 h-4" />}
                    <span>{copied ? 'Lien copié !' : 'Copier le lien'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowGuide(false)}
                    className="ink-btn bg-[#FAF7F0] text-[#141418] font-display font-bold text-xs py-2.5 px-4 rounded-md cursor-pointer"
                  >
                    Compris
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>,
          document.body,
        )}
    </>
  );
}

export function OfflineBanner() {
  const { isOnline } = usePWAInstall();
  if (isOnline) return null;

  return (
    <div className="fixed top-3 left-1/2 -translate-x-1/2 z-50 bg-[#141418] text-[#FAF7F0] border-2 border-[#FAF7F0] px-3 py-1 rounded-md flex items-center gap-1.5 text-xs font-bold pointer-events-none">
      <WifiOff className="w-3.5 h-3.5 text-[#F59E0B]" />
      <span>Hors-ligne · Solo disponible</span>
    </div>
  );
}
