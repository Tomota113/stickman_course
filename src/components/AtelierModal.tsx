import { useState } from 'react';
import {
  Award,
  Check,
  Copy,
  Download,
  Lock,
  MessageCircle,
  Sparkles,
  Trophy,
  Upload,
  X,
  Zap,
} from 'lucide-react';
import { CAMPAIGN_MISSIONS } from '../game/campaign';
import {
  AURA_CATALOG,
  CHALLENGES,
  EMOTE_CATALOG,
  exportProfileCode,
  HAT_CATALOG,
  importProfileCode,
  KO_EFFECT_CATALOG,
  WEAPON_SKIN_CATALOG,
  type ProgressionState,
} from '../game/progression';
import { TRACK_LIST, VECTOR_LIST } from '../game/tracks';
import type { AuraId, EmoteId, HatId, KoEffectId, TrackId, WeaponSkinId } from '../game/types';
import { InkCoinIcon } from './StickIcons';

interface AtelierModalProps {
  progression: ProgressionState;
  bestTimes: Partial<Record<TrackId, number>>;
  onSelectHat: (hatId: HatId) => void;
  onSelectAura: (auraId: AuraId) => void;
  onSelectWeaponSkin: (skinId: WeaponSkinId) => void;
  onSelectEmote: (emoteId: EmoteId) => void;
  onSelectKoEffect: (effectId: KoEffectId) => void;
  onImportProgression: (next: ProgressionState) => void;
  onClose: () => void;
}

type AtelierTab = 'hats' | 'auras' | 'weapons' | 'emotes' | 'ko' | 'challenges' | 'records' | 'backup';

function HatPreview({ hatId, accent }: { hatId: HatId; accent: string }) {
  return (
    <svg viewBox="0 0 40 40" className="w-9 h-9" aria-hidden="true">
      <circle cx="20" cy="24" r="9.5" fill="#FAF7F0" stroke="#141418" strokeWidth="2.6" />
      <circle cx="23.5" cy="23" r="1.4" fill="#141418" />
      {hatId === 'ninja' && (
        <g>
          <rect x="10" y="18" width="20" height="4" rx="1" fill={accent} stroke="#141418" strokeWidth="1.5" />
          <path d="M10 19 Q 3 16 2 22" stroke={accent} strokeWidth="2.8" strokeLinecap="round" fill="none" />
        </g>
      )}
      {hatId === 'crown' && (
        <path
          d="M11 16 L12 8 L17 13 L20 6 L23 13 L28 8 L29 16 Z"
          fill={accent}
          stroke="#141418"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
      )}
      {hatId === 'cowboy' && (
        <g>
          <path d="M13 15 L15 8 L25 8 L27 15 Z" fill={accent} stroke="#141418" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M6 16 Q 20 19 34 15" stroke="#141418" strokeWidth="3.2" strokeLinecap="round" fill="none" />
          <path d="M6 16 Q 20 19 34 15" stroke={accent} strokeWidth="1.6" strokeLinecap="round" fill="none" />
        </g>
      )}
      {hatId === 'samurai' && (
        <g>
          <path
            d="M9 17 Q 20 6 31 17 L 33 21 L 7 21 Z"
            fill={accent}
            stroke="#141418"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path d="M15 9 L 20 13 L 25 9" stroke="#F59E0B" strokeWidth="2.4" strokeLinecap="round" fill="none" />
        </g>
      )}
      {hatId === 'horns' && (
        <g>
          <path d="M13 16 Q 8 8 11 4 Q 15 9 17 15 Z" fill={accent} stroke="#141418" strokeWidth="1.6" />
          <path d="M27 16 Q 32 8 29 4 Q 25 9 23 15 Z" fill={accent} stroke="#141418" strokeWidth="1.6" />
        </g>
      )}
      {hatId === 'wizard' && (
        <g>
          <ellipse cx="20" cy="16" rx="13" ry="3" fill={accent} stroke="#141418" strokeWidth="1.7" />
          <path d="M12 16 Q 17 6 14 2 Q 24 7 28 16 Z" fill={accent} stroke="#141418" strokeWidth="1.7" />
          <circle cx="20" cy="11" r="2" fill="#F59E0B" />
        </g>
      )}
      {hatId === 'astronaut' && (
        <g>
          <circle cx="20" cy="23" r="13" fill="rgba(224,242,254,0.5)" stroke="#141418" strokeWidth="1.8" />
          <ellipse cx="24" cy="23" rx="6" ry="5" fill="#F59E0B" stroke="#141418" strokeWidth="1.5" />
        </g>
      )}
    </svg>
  );
}

function AuraPreview({ auraId, accent }: { auraId: AuraId; accent: string }) {
  return (
    <svg viewBox="0 0 40 40" className="w-9 h-9" aria-hidden="true">
      {auraId === 'cape' && (
        <path
          d="M19 18 Q 10 21 5 34 L 17 31 Z"
          fill={accent}
          stroke="#141418"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
      )}
      {auraId === 'ink_aura' && (
        <g fill="none" stroke="#141418" strokeWidth="2" strokeLinecap="round">
          <circle cx="20" cy="21" r="14" strokeDasharray="5 4" opacity="0.65" />
          <circle cx="9" cy="13" r="2.2" fill="#141418" />
          <circle cx="31" cy="27" r="2.6" fill="#141418" />
        </g>
      )}
      {auraId === 'electric' && (
        <g fill="none" stroke={accent} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M7 14 L 12 19 L 8 24 L 13 29" />
          <path d="M33 11 L 28 17 L 32 22 L 27 28" />
        </g>
      )}
      {auraId === 'plasma' && (
        <g fill="none" strokeWidth="2.2">
          <circle cx="20" cy="21" r="15" stroke="#06B6D4" strokeDasharray="8 5" />
          <circle cx="20" cy="21" r="11" stroke="#EC4899" strokeDasharray="6 4" />
        </g>
      )}
      {auraId === 'rainbow' && (
        <g fill="none" strokeWidth="2.4" strokeLinecap="round">
          <path d="M4 17 Q 12 15 19 18" stroke="#E11D48" />
          <path d="M4 21 Q 12 19 19 22" stroke="#F59E0B" />
          <path d="M4 25 Q 12 23 19 26" stroke="#16A34A" />
          <path d="M4 29 Q 12 27 19 30" stroke="#2563EB" />
        </g>
      )}
      <circle cx="21" cy="12" r="5" fill="#141418" />
      <path d="M21 17 L 20 28 M20 28 L 15 35 M20 28 L 26 35 M21 20 L 28 24" stroke="#141418" strokeWidth="2.8" strokeLinecap="round" />
    </svg>
  );
}

function WeaponSkinPreview({ accent, secondary }: { accent: string; secondary?: string }) {
  const bladeFill = secondary ?? '#FAF7F0';
  return (
    <svg viewBox="0 0 40 40" className="w-9 h-9" aria-hidden="true">
      <path
        d="M11 27 Q 22 18 34 7 L 31 15 Q 20 24 14 30 Z"
        fill={bladeFill}
        stroke="#141418"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path d="M6 32 L 13 27" stroke={accent} strokeWidth="4" strokeLinecap="round" />
      <path d="M10 24 L 16 30" stroke="#141418" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

export function AtelierModal({
  progression,
  bestTimes,
  onSelectHat,
  onSelectAura,
  onSelectWeaponSkin,
  onSelectEmote,
  onSelectKoEffect,
  onImportProgression,
  onClose,
}: AtelierModalProps) {
  const [tab, setTab] = useState<AtelierTab>('hats');
  const [copiedCode, setCopiedCode] = useState(false);
  const [importInput, setImportInput] = useState('');
  const [importStatus, setImportStatus] = useState<{ ok: boolean; msg: string } | null>(null);

  const completedCount = progression.completedChallenges.length;
  const medalCount = Object.keys(progression.campaignMedals).length;
  const exportCode = exportProfileCode(progression);

  const handleCopyProfile = () => {
    navigator.clipboard?.writeText(exportCode).catch(() => {});
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 1800);
  };

  const handleImportProfile = () => {
    const parsed = importProfileCode(importInput);
    if (!parsed) {
      setImportStatus({ ok: false, msg: 'Code invalide. Vérifie qu’il commence par SRPROF1:.' });
      return;
    }
    onImportProgression(parsed);
    setImportInput('');
    setImportStatus({ ok: true, msg: 'Profil importé et sauvegardé !' });
  };

  const renderBadge = (equipped: boolean, unlocked: boolean, canAfford: boolean, cost: number) => {
    if (equipped) {
      return (
        <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#FAF7F0] bg-[#16A34A] border-2 border-[#141418] px-2 py-1 rounded">
          <Check className="w-3.5 h-3.5" />
          Équipé
        </span>
      );
    }
    if (unlocked) {
      return (
        <span className="inline-flex items-center text-[11px] font-extrabold text-[#141418] bg-[#EAE5DA] border-2 border-[#141418] px-2 py-1 rounded">
          Équiper
        </span>
      );
    }
    return (
      <span
        className={`inline-flex items-center gap-1 text-[11px] font-mono-num font-extrabold border-2 border-[#141418] px-2 py-1 rounded ${
          canAfford ? 'bg-[#E11D48] text-[#FAF7F0]' : 'bg-[#EAE5DA] text-[#57534E]'
        }`}
      >
        {!canAfford && <Lock className="w-3 h-3" />}
        {cost}
      </span>
    );
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-2.5 sm:p-4 bg-[#141418]/45">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="atelier-title"
        className="ink-card w-full max-w-2xl max-h-[92dvh] rounded-lg p-4 sm:p-5 flex flex-col gap-3 overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b-2 border-[#141418]/15 pb-2.5">
          <div>
            <h2 id="atelier-title" className="font-display font-extrabold text-xl sm:text-2xl text-[#141418]">
              Atelier, Records &amp; Sauvegarde
            </h2>
            <p className="text-xs font-medium text-[#57534E] mt-0.5">
              Débloque accessoires, émotes et effets K.O. avec tes pièces d’encre.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <div
              data-testid="atelier-coins"
              className="flex items-center gap-1.5 bg-[#FEF3C7] border-2 border-[#141418] rounded-md px-2.5 py-1 shadow-[2px_2px_0_#141418]"
            >
              <InkCoinIcon className="w-4 h-4" />
              <span className="font-mono-num font-extrabold text-sm text-[#141418]">
                {progression.coins}
              </span>
            </div>
            <button
              type="button"
              aria-label="Fermer l’Atelier"
              onClick={onClose}
              className="ink-btn w-9 h-9 bg-[#FAF7F0] text-[#141418] rounded-md flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Lifetime Compact Stats */}
        <div className="grid grid-cols-4 gap-2 text-center">
          <div className="bg-[#EAE5DA] border-2 border-[#141418] rounded-md py-1 px-2">
            <div className="text-[10px] font-bold uppercase text-[#57534E]">Victoires</div>
            <div className="font-mono-num font-extrabold text-base text-[#141418]">{progression.stats.wins}</div>
          </div>
          <div className="bg-[#EAE5DA] border-2 border-[#141418] rounded-md py-1 px-2">
            <div className="text-[10px] font-bold uppercase text-[#57534E]">K.O.</div>
            <div className="font-mono-num font-extrabold text-base text-[#141418]">{progression.stats.totalKOs}</div>
          </div>
          <div className="bg-[#EAE5DA] border-2 border-[#141418] rounded-md py-1 px-2">
            <div className="text-[10px] font-bold uppercase text-[#57534E]">Campagne</div>
            <div className="font-mono-num font-extrabold text-base text-[#E11D48]">
              {medalCount}/{CAMPAIGN_MISSIONS.length}
            </div>
          </div>
          <div className="bg-[#EAE5DA] border-2 border-[#141418] rounded-md py-1 px-2">
            <div className="text-[10px] font-bold uppercase text-[#57534E]">Défis</div>
            <div className="font-mono-num font-extrabold text-base text-[#141418]">
              {completedCount}/{CHALLENGES.length}
            </div>
          </div>
        </div>

        {/* 8 Compact Tabs */}
        <div
          role="tablist"
          aria-label="Sections de l’Atelier"
          className="grid grid-cols-4 gap-1 p-1 bg-[#EAE5DA] border-2 border-[#141418] rounded-md"
        >
          {(
            [
              { id: 'hats', label: 'Chapeaux' },
              { id: 'auras', label: 'Auras' },
              { id: 'weapons', label: 'Armes' },
              { id: 'emotes', label: 'Émotes' },
              { id: 'ko', label: 'Effets K.O.' },
              { id: 'challenges', label: `Défis (${completedCount})` },
              { id: 'records', label: 'Records' },
              { id: 'backup', label: 'Sauvegarde' },
            ] as const
          ).map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                data-atelier-tab={t.id}
                aria-selected={active}
                onClick={() => setTab(t.id)}
                className={`py-1.5 px-1.5 text-[11px] sm:text-xs font-bold rounded cursor-pointer transition-colors whitespace-nowrap ${
                  active ? 'bg-[#141418] text-[#FAF7F0]' : 'text-[#141418] hover:bg-[#FAF7F0]/70'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Content Scroll Region */}
        <div className="flex-1 overflow-y-auto pr-1">
          {tab === 'hats' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {HAT_CATALOG.map((item) => {
                const unlocked = progression.unlockedHats.includes(item.id);
                const equipped = progression.equippedHat === item.id;
                const canAfford = progression.coins >= item.cost;
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={!unlocked && !canAfford}
                    onClick={() => onSelectHat(item.id)}
                    className={`text-left p-2.5 rounded-md border-2 transition-all flex items-center justify-between gap-2.5 ${
                      equipped
                        ? 'bg-[#FEF3C7] border-[#141418] shadow-[3px_3px_0_#141418] cursor-pointer'
                        : unlocked
                          ? 'bg-[#FAF7F0] border-[#141418] hover:bg-[#F5EFE2] cursor-pointer'
                          : canAfford
                            ? 'bg-[#FAF7F0] border-[#141418] hover:bg-[#FFE4E6] cursor-pointer'
                            : 'bg-[#EAE5DA]/75 border-[#141418]/35 opacity-70 cursor-not-allowed'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-10 h-10 rounded-md border-2 border-[#141418] bg-[#FAF7F0] flex items-center justify-center shrink-0">
                        <HatPreview hatId={item.id} accent={item.accent} />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-extrabold text-[#141418] truncate">{item.name}</div>
                        <div className="text-[11px] font-medium text-[#57534E] leading-tight">
                          {item.description}
                        </div>
                      </div>
                    </div>
                    <div className="shrink-0">{renderBadge(equipped, unlocked, canAfford, item.cost)}</div>
                  </button>
                );
              })}
            </div>
          )}

          {tab === 'auras' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {AURA_CATALOG.map((item) => {
                const unlocked = progression.unlockedAuras.includes(item.id);
                const equipped = progression.equippedAura === item.id;
                const canAfford = progression.coins >= item.cost;
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={!unlocked && !canAfford}
                    onClick={() => onSelectAura(item.id)}
                    className={`text-left p-2.5 rounded-md border-2 transition-all flex items-center justify-between gap-2.5 ${
                      equipped
                        ? 'bg-[#FEF3C7] border-[#141418] shadow-[3px_3px_0_#141418] cursor-pointer'
                        : unlocked
                          ? 'bg-[#FAF7F0] border-[#141418] hover:bg-[#F5EFE2] cursor-pointer'
                          : canAfford
                            ? 'bg-[#FAF7F0] border-[#141418] hover:bg-[#FFE4E6] cursor-pointer'
                            : 'bg-[#EAE5DA]/75 border-[#141418]/35 opacity-70 cursor-not-allowed'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-10 h-10 rounded-md border-2 border-[#141418] bg-[#FAF7F0] flex items-center justify-center shrink-0">
                        <AuraPreview auraId={item.id} accent={item.accent} />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-extrabold text-[#141418] truncate">{item.name}</div>
                        <div className="text-[11px] font-medium text-[#57534E] leading-tight">
                          {item.description}
                        </div>
                      </div>
                    </div>
                    <div className="shrink-0">{renderBadge(equipped, unlocked, canAfford, item.cost)}</div>
                  </button>
                );
              })}
            </div>
          )}

          {tab === 'weapons' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {WEAPON_SKIN_CATALOG.map((item) => {
                const unlocked = progression.unlockedWeaponSkins.includes(item.id);
                const equipped = progression.equippedWeaponSkin === item.id;
                const canAfford = progression.coins >= item.cost;
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={!unlocked && !canAfford}
                    onClick={() => onSelectWeaponSkin(item.id)}
                    className={`text-left p-2.5 rounded-md border-2 transition-all flex items-center justify-between gap-2.5 ${
                      equipped
                        ? 'bg-[#FEF3C7] border-[#141418] shadow-[3px_3px_0_#141418] cursor-pointer'
                        : unlocked
                          ? 'bg-[#FAF7F0] border-[#141418] hover:bg-[#F5EFE2] cursor-pointer'
                          : canAfford
                            ? 'bg-[#FAF7F0] border-[#141418] hover:bg-[#FFE4E6] cursor-pointer'
                            : 'bg-[#EAE5DA]/75 border-[#141418]/35 opacity-70 cursor-not-allowed'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-10 h-10 rounded-md border-2 border-[#141418] bg-[#FAF7F0] flex items-center justify-center shrink-0">
                        <WeaponSkinPreview accent={item.accent} secondary={item.secondary} />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-extrabold text-[#141418] truncate">{item.name}</div>
                        <div className="text-[11px] font-medium text-[#57534E] leading-tight">
                          {item.description}
                        </div>
                      </div>
                    </div>
                    <div className="shrink-0">{renderBadge(equipped, unlocked, canAfford, item.cost)}</div>
                  </button>
                );
              })}
            </div>
          )}

          {tab === 'emotes' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {EMOTE_CATALOG.map((item) => {
                const unlocked = progression.unlockedEmotes.includes(item.id);
                const equipped = progression.equippedEmote === item.id;
                const canAfford = progression.coins >= item.cost;
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={!unlocked && !canAfford}
                    onClick={() => onSelectEmote(item.id)}
                    className={`text-left p-2.5 rounded-md border-2 transition-all flex items-center justify-between gap-2.5 ${
                      equipped
                        ? 'bg-[#FEF3C7] border-[#141418] shadow-[3px_3px_0_#141418] cursor-pointer'
                        : unlocked
                          ? 'bg-[#FAF7F0] border-[#141418] hover:bg-[#F5EFE2] cursor-pointer'
                          : canAfford
                            ? 'bg-[#FAF7F0] border-[#141418] hover:bg-[#FFE4E6] cursor-pointer'
                            : 'bg-[#EAE5DA]/75 border-[#141418]/35 opacity-70 cursor-not-allowed'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className="w-10 h-10 rounded-md border-2 border-[#141418] flex items-center justify-center shrink-0"
                        style={{ backgroundColor: item.accent + '22' }}
                      >
                        <MessageCircle className="w-5 h-5" style={{ color: item.accent }} />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-extrabold text-[#141418] truncate">{item.name}</div>
                        <div className="text-[11px] font-medium text-[#57534E] leading-tight">
                          {item.description}
                        </div>
                      </div>
                    </div>
                    <div className="shrink-0">{renderBadge(equipped, unlocked, canAfford, item.cost)}</div>
                  </button>
                );
              })}
            </div>
          )}

          {tab === 'ko' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {KO_EFFECT_CATALOG.map((item) => {
                const unlocked = progression.unlockedKoEffects.includes(item.id);
                const equipped = progression.equippedKoEffect === item.id;
                const canAfford = progression.coins >= item.cost;
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={!unlocked && !canAfford}
                    onClick={() => onSelectKoEffect(item.id)}
                    className={`text-left p-2.5 rounded-md border-2 transition-all flex items-center justify-between gap-2.5 ${
                      equipped
                        ? 'bg-[#FEF3C7] border-[#141418] shadow-[3px_3px_0_#141418] cursor-pointer'
                        : unlocked
                          ? 'bg-[#FAF7F0] border-[#141418] hover:bg-[#F5EFE2] cursor-pointer'
                          : canAfford
                            ? 'bg-[#FAF7F0] border-[#141418] hover:bg-[#FFE4E6] cursor-pointer'
                            : 'bg-[#EAE5DA]/75 border-[#141418]/35 opacity-70 cursor-not-allowed'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className="w-10 h-10 rounded-md border-2 border-[#141418] flex items-center justify-center shrink-0"
                        style={{ backgroundColor: item.accent + '26' }}
                      >
                        <Zap className="w-5 h-5" style={{ color: item.accent }} />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-extrabold text-[#141418] truncate">{item.name}</div>
                        <div className="text-[11px] font-medium text-[#57534E] leading-tight">
                          {item.description}
                        </div>
                      </div>
                    </div>
                    <div className="shrink-0">{renderBadge(equipped, unlocked, canAfford, item.cost)}</div>
                  </button>
                );
              })}
            </div>
          )}

          {tab === 'challenges' && (
            <div className="flex flex-col gap-2">
              {CHALLENGES.map((ch) => {
                const current = progression.stats[ch.statKey];
                const completed = progression.completedChallenges.includes(ch.id);
                const pct = Math.min(100, Math.round((current / Math.max(1, ch.target)) * 100));
                return (
                  <div
                    key={ch.id}
                    className={`p-2.5 rounded-md border-2 border-[#141418] flex flex-col gap-1 ${
                      completed ? 'bg-[#DCFCE7]' : 'bg-[#FAF7F0]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        {completed ? (
                          <Trophy className="w-4 h-4 text-[#16A34A] shrink-0" />
                        ) : (
                          <Sparkles className="w-4 h-4 text-[#F59E0B] shrink-0" />
                        )}
                        <span className="text-sm font-extrabold text-[#141418] truncate">{ch.title}</span>
                      </div>
                      <span className="inline-flex items-center gap-1 text-xs font-mono-num font-extrabold bg-[#FEF3C7] border border-[#141418] px-2 py-0.5 rounded shrink-0">
                        +{ch.rewardCoins}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3 text-[11px] font-medium text-[#57534E]">
                      <span>{ch.description}</span>
                      <span className="font-mono-num font-bold text-[#141418] shrink-0">
                        {Math.min(current, ch.target)}/{ch.target}
                      </span>
                    </div>
                    <div className="h-2 bg-[#EAE5DA] border border-[#141418] rounded-xs overflow-hidden">
                      <div
                        className="h-full"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: completed ? '#16A34A' : '#E11D48',
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'records' && (
            <div className="flex flex-col gap-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {[...TRACK_LIST, ...VECTOR_LIST].map((track) => {
                  const rec = bestTimes[track.id];
                  return (
                    <div
                      key={track.id}
                      className="flex items-center justify-between px-3 py-2 bg-[#FAF7F0] border-2 border-[#141418] rounded-md"
                    >
                      <span className="text-xs font-extrabold text-[#141418] truncate">{track.name}</span>
                      <span className="font-mono-num text-xs font-extrabold text-[#0891B2]">
                        {rec !== undefined ? `${rec.toFixed(2)}s` : '—'}
                      </span>
                    </div>
                  );
                })}
              </div>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="bg-[#FEF3C7] border-2 border-[#141418] rounded-md p-2">
                  <div className="text-[10px] font-bold uppercase text-[#57534E]">Meilleure Vague</div>
                  <div className="font-mono-num font-extrabold text-lg text-[#E11D48]">
                    {progression.stats.bestSurvivalWave}
                  </div>
                </div>
                <div className="bg-[#FEF3C7] border-2 border-[#141418] rounded-md p-2">
                  <div className="text-[10px] font-bold uppercase text-[#57534E]">Max Combo</div>
                  <div className="font-mono-num font-extrabold text-lg text-[#141418]">
                    {progression.stats.bestCombo}x
                  </div>
                </div>
                <div className="bg-[#FEF3C7] border-2 border-[#141418] rounded-md p-2">
                  <div className="text-[10px] font-bold uppercase text-[#57534E]">Parades / Esquives</div>
                  <div className="font-mono-num font-extrabold text-lg text-[#141418]">
                    {progression.stats.perfectDodges}
                  </div>
                </div>
              </div>
              <div className="bg-[#FAF7F0] border-2 border-[#141418] rounded-md p-2.5 flex flex-col gap-1.5">
                <div className="text-xs font-extrabold uppercase text-[#57534E] flex items-center gap-1.5">
                  <Award className="w-4 h-4 text-[#E11D48]" />
                  <span>Médailles Campagne ({medalCount}/{CAMPAIGN_MISSIONS.length})</span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {CAMPAIGN_MISSIONS.map((m) => {
                    const medal = progression.campaignMedals[m.id];
                    return (
                      <div
                        key={m.id}
                        className="flex items-center justify-between px-2 py-1 bg-[#EAE5DA]/70 border border-[#141418]/40 rounded text-[11px] font-bold"
                      >
                        <span className="truncate text-[#141418]">{m.title}</span>
                        <span className="text-[10px] font-extrabold uppercase text-[#E11D48]">
                          {medal === 'gold' ? 'Or' : medal === 'silver' ? 'Argent' : medal === 'bronze' ? 'Bronze' : '—'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {tab === 'backup' && (
            <div className="flex flex-col gap-3">
              <div className="bg-[#FAF7F0] border-2 border-[#141418] rounded-md p-3 flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase text-[#141418] flex items-center gap-1.5">
                    <Download className="w-4 h-4 text-[#2563EB]" />
                    Exporter ton profil
                  </span>
                  <button
                    type="button"
                    data-testid="copy-profile-code-btn"
                    onClick={handleCopyProfile}
                    className="ink-btn bg-[#FEF3C7] text-[#141418] text-xs font-bold px-2.5 py-1 rounded flex items-center gap-1 cursor-pointer"
                  >
                    {copiedCode ? <Check className="w-3.5 h-3.5 text-[#16A34A]" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedCode ? 'Copié !' : 'Copier le code'}
                  </button>
                </div>
                <textarea
                  readOnly
                  value={exportCode}
                  rows={2}
                  aria-label="Code d'export du profil"
                  className="w-full p-2 text-[10px] font-mono-num bg-[#EAE5DA] border border-[#141418] rounded resize-none text-[#141418]"
                />
                <p className="text-[11px] font-medium text-[#57534E]">
                  Conserve ce code pour transférer tes pièces, médailles et cosmétiques sur un autre appareil.
                </p>
              </div>

              <div className="bg-[#FAF7F0] border-2 border-[#141418] rounded-md p-3 flex flex-col gap-2">
                <span className="text-xs font-extrabold uppercase text-[#141418] flex items-center gap-1.5">
                  <Upload className="w-4 h-4 text-[#E11D48]" />
                  Importer un profil
                </span>
                <textarea
                  value={importInput}
                  onChange={(e) => setImportInput(e.target.value)}
                  rows={2}
                  placeholder="Colle ici ton code SRPROF1:..."
                  aria-label="Code d'import du profil"
                  className="w-full p-2 text-[11px] font-mono-num bg-[#FAF7F0] border-2 border-[#141418] rounded resize-none text-[#141418]"
                />
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    data-testid="import-profile-code-btn"
                    disabled={!importInput.trim()}
                    onClick={handleImportProfile}
                    className="ink-btn bg-[#141418] text-[#FAF7F0] disabled:opacity-45 text-xs font-bold px-3.5 py-1.5 rounded cursor-pointer"
                  >
                    Restaurer le profil
                  </button>
                  {importStatus && (
                    <span
                      className={`text-xs font-bold ${
                        importStatus.ok ? 'text-[#16A34A]' : 'text-[#DC2626]'
                      }`}
                    >
                      {importStatus.msg}
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

