import { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Eraser,
  Play,
  Plus,
  RotateCcw,
  Save,
  Share2,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { WORLD_THEMES } from '../game/constants';
import {
  createStarterCustomMap,
  decodeMapCode,
  deleteCustomMap,
  encodeMapCode,
  saveCustomMap,
  type CustomMapDefinition,
  type CustomMapItem,
  type EditorToolKind,
} from '../game/customMaps';

interface EditorModalProps {
  savedMaps: CustomMapDefinition[];
  initialMap?: CustomMapDefinition | null;
  onMapsChanged: (maps: CustomMapDefinition[]) => void;
  onPlayMap: (map: CustomMapDefinition) => void;
  onClose: () => void;
}

const TOOL_LIST: Array<{ id: EditorToolKind; label: string; color: string }> = [
  { id: 'solid', label: 'Solide', color: '#57534E' },
  { id: 'oneway', label: 'Traversable', color: '#78716C' },
  { id: 'destructible', label: 'Destructible', color: '#D97706' },
  { id: 'vault_box', label: 'Bloc Vault', color: '#0891B2' },
  { id: 'overhead_beam', label: 'Poutre Basse', color: '#7C3AED' },
  { id: 'bounce', label: 'Ressort', color: '#2563EB' },
  { id: 'boost', label: 'Turbo', color: '#CA8A04' },
  { id: 'hazard', label: 'Piques', color: '#E11D48' },
  { id: 'grapple', label: 'Grappin', color: '#0284C7' },
  { id: 'jetpack', label: 'Jetpack', color: '#EA580C' },
  { id: 'cannon', label: 'Canon', color: '#1F2937' },
  { id: 'zipline', label: 'Tyrolienne', color: '#B45309' },
  { id: 'crate', label: 'Caisse ?', color: '#F59E0B' },
  { id: 'erase', label: 'Gomme', color: '#DC2626' },
];

const VIEW_W = 1120;
const VIEW_H = 620;
const WORLD_MIN_Y = -40;

export function EditorModal({
  savedMaps,
  initialMap = null,
  onMapsChanged,
  onPlayMap,
  onClose,
}: EditorModalProps) {
  const [map, setMap] = useState<CustomMapDefinition>(
    () => initialMap ?? savedMaps[0] ?? createStarterCustomMap(false),
  );
  const [tool, setTool] = useState<EditorToolKind>('solid');
  const [scrollX, setScrollX] = useState<number>(0);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [showSharePanel, setShowSharePanel] = useState(false);
  const [importCode, setImportCode] = useState('');
  const [copiedMapCode, setCopiedMapCode] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const maxScrollX = map.isArena ? 0 : 1800;

  useEffect(() => {
    if (map.isArena && scrollX !== 0) setScrollX(0);
  }, [map.isArena, scrollX]);

  // Render live editor preview canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const scaleX = w / VIEW_W;
    const scaleY = h / VIEW_H;

    // Background theme
    const bg =
      map.theme === 'blueprint' ? '#EDF3F8' : map.theme === 'studio' ? '#F3EFE6' : '#F6F2E8';
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.scale(scaleX, scaleY);
    ctx.translate(-scrollX, -WORLD_MIN_Y);

    // 40px snap grid
    ctx.strokeStyle = 'rgba(20, 20, 24, 0.08)';
    ctx.lineWidth = 1;
    const startX = Math.floor(scrollX / 40) * 40;
    ctx.beginPath();
    for (let gx = startX; gx <= scrollX + VIEW_W; gx += 40) {
      ctx.moveTo(gx, WORLD_MIN_Y);
      ctx.lineTo(gx, WORLD_MIN_Y + VIEW_H);
    }
    for (let gy = WORLD_MIN_Y; gy <= WORLD_MIN_Y + VIEW_H; gy += 40) {
      ctx.moveTo(scrollX, gy);
      ctx.lineTo(scrollX + VIEW_W, gy);
    }
    ctx.stroke();

    // Spawn indicator
    const spawnX = map.isArena ? 240 : 120;
    const spawnY = map.isArena ? 380 : 360;
    ctx.fillStyle = '#16A34A';
    ctx.strokeStyle = '#141418';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(spawnX, spawnY - 14, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.font = '800 11px "Bricolage Grotesque", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#141418';
    ctx.fillText('DÉPART', spawnX, spawnY - 28);

    // Draw all items
    for (const item of map.items) {
      if (
        item.kind === 'solid' ||
        item.kind === 'oneway' ||
        item.kind === 'destructible' ||
        item.kind === 'bounce' ||
        item.kind === 'boost' ||
        item.kind === 'hazard'
      ) {
        const iw = item.w ?? (item.kind === 'bounce' ? 96 : item.kind === 'boost' ? 120 : 180);
        const ih = item.h ?? (item.kind === 'solid' ? 40 : 18);
        const fill =
          item.kind === 'solid'
            ? '#EAE5DA'
            : item.kind === 'oneway'
              ? '#FAF7F0'
              : item.kind === 'destructible'
                ? '#FDE68A'
                : item.kind === 'bounce'
                  ? '#2563EB'
                  : item.kind === 'boost'
                    ? '#FEF08A'
                    : '#E11D48';
        ctx.fillStyle = fill;
        ctx.strokeStyle = '#141418';
        ctx.lineWidth = 2.5;
        ctx.fillRect(item.x, item.y, iw, ih);
        ctx.strokeRect(item.x, item.y, iw, ih);
        if (item.kind === 'destructible') {
          ctx.beginPath();
          ctx.moveTo(item.x + iw * 0.45, item.y);
          ctx.lineTo(item.x + iw * 0.55, item.y + ih);
          ctx.stroke();
        }
      } else if (item.kind === 'grapple') {
        ctx.fillStyle = '#DBEAFE';
        ctx.strokeStyle = '#2563EB';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(item.x, item.y, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (item.kind === 'jetpack') {
        ctx.fillStyle = '#DC2626';
        ctx.strokeStyle = '#141418';
        ctx.lineWidth = 2.2;
        ctx.fillRect(item.x - 10, item.y - 12, 20, 24);
        ctx.strokeRect(item.x - 10, item.y - 12, 20, 24);
        ctx.fillStyle = '#FAF7F0';
        ctx.font = '800 9px "Bricolage Grotesque", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('JP', item.x, item.y + 3);
      } else if (item.kind === 'cannon') {
        ctx.save();
        ctx.translate(item.x, item.y);
        ctx.rotate(-Math.PI * 0.28);
        ctx.fillStyle = '#1F2937';
        ctx.strokeStyle = '#141418';
        ctx.lineWidth = 2.4;
        ctx.fillRect(-16, -11, 34, 22);
        ctx.strokeRect(-16, -11, 34, 22);
        ctx.fillStyle = '#F59E0B';
        ctx.fillRect(12, -11, 6, 22);
        ctx.restore();
      } else if (item.kind === 'zipline') {
        const x2 = item.x2 ?? item.x + 360;
        const y2 = item.y2 ?? item.y + 110;
        ctx.strokeStyle = '#141418';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(item.x, item.y);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        ctx.fillStyle = '#F59E0B';
        ctx.beginPath();
        ctx.arc(item.x, item.y, 7, 0, Math.PI * 2);
        ctx.arc(x2, y2, 7, 0, Math.PI * 2);
        ctx.fill();
      } else if (item.kind === 'crate') {
        ctx.fillStyle = '#FDE68A';
        ctx.strokeStyle = '#141418';
        ctx.lineWidth = 2.2;
        ctx.fillRect(item.x - 13, item.y - 13, 26, 26);
        ctx.strokeRect(item.x - 13, item.y - 13, 26, 26);
        ctx.fillStyle = '#141418';
        ctx.font = '800 15px "Bricolage Grotesque", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('?', item.x, item.y + 5);
      } else if (item.kind === 'vault_box') {
        const iw = item.w ?? 56;
        const ih = item.h ?? 36;
        ctx.fillStyle = '#67E8F9';
        ctx.strokeStyle = '#141418';
        ctx.lineWidth = 2.4;
        ctx.fillRect(item.x, item.y, iw, ih);
        ctx.strokeRect(item.x, item.y, iw, ih);
        ctx.fillStyle = '#141418';
        ctx.font = '800 9px "Bricolage Grotesque", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('VAULT', item.x + iw * 0.5, item.y + ih * 0.5 + 3);
      } else if (item.kind === 'overhead_beam') {
        const iw = item.w ?? 180;
        const ih = item.h ?? 26;
        ctx.fillStyle = '#C4B5FD';
        ctx.strokeStyle = '#141418';
        ctx.lineWidth = 2.4;
        ctx.fillRect(item.x, item.y, iw, ih);
        ctx.strokeRect(item.x, item.y, iw, ih);
        ctx.fillStyle = '#141418';
        ctx.font = '800 9px "Bricolage Grotesque", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('GLISSADE', item.x + iw * 0.5, item.y + ih * 0.5 + 3);
      }
    }

    ctx.restore();
  }, [map, scrollX]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const normX = (e.clientX - rect.left) / Math.max(1, rect.width);
    const normY = (e.clientY - rect.top) / Math.max(1, rect.height);
    const rawX = scrollX + normX * VIEW_W;
    const rawY = WORLD_MIN_Y + normY * VIEW_H;
    const wx = Math.round(rawX / 20) * 20;
    const wy = Math.round(rawY / 20) * 20;

    if (tool === 'erase') {
      // Find closest item within 75px
      let bestIdx = -1;
      let bestDist = 75;
      map.items.forEach((it, idx) => {
        const cx = it.w ? it.x + it.w * 0.5 : it.x;
        const cy = it.h ? it.y + it.h * 0.5 : it.y;
        const d = Math.hypot(cx - rawX, cy - rawY);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = idx;
        }
      });
      if (bestIdx >= 0) {
        setMap((prev) => ({
          ...prev,
          items: prev.items.filter((_, idx) => idx !== bestIdx),
        }));
      }
      return;
    }

    const newItem: CustomMapItem = {
      id: `it_${Date.now()}_${Math.floor(Math.random() * 999)}`,
      kind: tool,
      x: wx,
      y: wy,
    };

    if (tool === 'solid') {
      newItem.x = wx - 110;
      newItem.w = 220;
      newItem.h = 36;
    } else if (tool === 'oneway' || tool === 'destructible') {
      newItem.x = wx - 90;
      newItem.w = 180;
      newItem.h = 18;
    } else if (tool === 'bounce') {
      newItem.x = wx - 48;
      newItem.w = 96;
      newItem.h = 16;
    } else if (tool === 'boost') {
      newItem.x = wx - 65;
      newItem.w = 130;
      newItem.h = 14;
    } else if (tool === 'hazard') {
      newItem.x = wx - 50;
      newItem.w = 100;
      newItem.h = 18;
    } else if (tool === 'zipline') {
      newItem.x2 = wx + 340;
      newItem.y2 = wy + 100;
    } else if (tool === 'vault_box') {
      newItem.x = wx - 28;
      newItem.y = wy - 18;
      newItem.w = 56;
      newItem.h = 36;
    } else if (tool === 'overhead_beam') {
      newItem.x = wx - 90;
      newItem.y = wy - 13;
      newItem.w = 180;
      newItem.h = 26;
    }

    setMap((prev) => ({
      ...prev,
      items: [...prev.items, newItem],
    }));
  };

  const handleSave = () => {
    const cleanMap: CustomMapDefinition = {
      ...map,
      name: map.name.trim() || (map.isArena ? 'Arène Perso' : 'Parcours Perso'),
      updatedAt: Date.now(),
    };
    const updated = saveCustomMap(cleanMap);
    setMap(cleanMap);
    onMapsChanged(updated);
    setSaveNotice('Sauvegardé !');
    window.setTimeout(() => setSaveNotice(null), 1600);
  };

  const handlePlay = () => {
    const cleanMap: CustomMapDefinition = {
      ...map,
      name: map.name.trim() || (map.isArena ? 'Arène Perso' : 'Parcours Perso'),
      updatedAt: Date.now(),
    };
    const updated = saveCustomMap(cleanMap);
    onMapsChanged(updated);
    onPlayMap(cleanMap);
  };

  const handleDeleteSaved = (id: string) => {
    const updated = deleteCustomMap(id);
    onMapsChanged(updated);
    if (map.id === id) {
      setMap(updated[0] ?? createStarterCustomMap(map.isArena));
    }
  };

  const handleCopyShareCode = () => {
    const code = encodeMapCode(map);
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopiedMapCode(true);
    setSaveNotice('Code copié !');
    window.setTimeout(() => {
      setCopiedMapCode(false);
      setSaveNotice(null);
    }, 1800);
  };

  const handleImportMapCode = () => {
    const decoded = decodeMapCode(importCode);
    if (!decoded) {
      setSaveNotice('Code invalide (SRMAP1:...)');
      window.setTimeout(() => setSaveNotice(null), 2200);
      return;
    }
    const updated = saveCustomMap(decoded);
    setMap(decoded);
    onMapsChanged(updated);
    setImportCode('');
    setShowSharePanel(false);
    setSaveNotice('Map importée !');
    window.setTimeout(() => setSaveNotice(null), 1800);
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-2 sm:p-4 bg-[#141418]/50">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="editor-title"
        data-testid="editor-modal"
        className="ink-card w-full max-w-5xl max-h-[94dvh] rounded-lg p-3 sm:p-5 flex flex-col gap-3 overflow-hidden"
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#141418]/15 pb-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <h2 id="editor-title" className="font-display font-extrabold text-xl sm:text-2xl text-[#141418]">
              Éditeur de Map
            </h2>
            <input
              type="text"
              value={map.name}
              onChange={(e) => setMap((prev) => ({ ...prev, name: e.target.value.slice(0, 26) }))}
              aria-label="Nom de la carte"
              placeholder="Nom de la carte"
              className="bg-[#FAF7F0] border-2 border-[#141418] rounded px-2.5 py-1 text-xs sm:text-sm font-bold text-[#141418] w-44 sm:w-52"
            />
            <div className="flex items-center p-0.5 bg-[#EAE5DA] border-2 border-[#141418] rounded">
              <button
                type="button"
                onClick={() => setMap((prev) => ({ ...prev, isArena: false }))}
                className={`px-2 py-0.5 text-xs font-bold rounded cursor-pointer ${
                  !map.isArena ? 'bg-[#141418] text-[#FAF7F0]' : 'text-[#141418]'
                }`}
              >
                Parcours
              </button>
              <button
                type="button"
                onClick={() => setMap((prev) => ({ ...prev, isArena: true }))}
                className={`px-2 py-0.5 text-xs font-bold rounded cursor-pointer ${
                  map.isArena ? 'bg-[#E11D48] text-[#FAF7F0]' : 'text-[#141418]'
                }`}
              >
                Arène
              </button>
            </div>
            <div className="hidden md:flex items-center gap-1">
              {WORLD_THEMES.map((wt) => (
                <button
                  key={wt.id}
                  type="button"
                  onClick={() => setMap((prev) => ({ ...prev, worldTheme: wt.id }))}
                  className={`px-1.5 py-1 text-[10px] font-bold rounded border-2 cursor-pointer flex items-center gap-1 ${
                    (map.worldTheme ?? 'classic') === wt.id
                      ? 'bg-[#FEF3C7] border-[#141418] text-[#141418]'
                      : 'bg-[#FAF7F0] border-[#141418]/30 text-[#57534E]'
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-full border border-[#141418]"
                    style={{ backgroundColor: wt.accent }}
                  />
                  <span>{wt.label}</span>
                </button>
              ))}
            </div>
            <button
              type="button"
              data-testid="editor-share-toggle-btn"
              onClick={() => setShowSharePanel((v) => !v)}
              className={`px-2 py-1 text-xs font-bold rounded border-2 border-[#141418] flex items-center gap-1 cursor-pointer ${
                showSharePanel ? 'bg-[#141418] text-[#FAF7F0]' : 'bg-[#DBEAFE] text-[#141418]'
              }`}
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Code</span>
            </button>
          </div>

          <button
            type="button"
            aria-label="Fermer l’Éditeur"
            onClick={onClose}
            className="ink-btn w-8 h-8 sm:w-9 sm:h-9 bg-[#FAF7F0] text-[#141418] rounded-md flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Share / Import Map Code Panel */}
        {showSharePanel && (
          <div
            data-testid="editor-share-panel"
            className="bg-[#FAF7F0] border-2 border-[#141418] rounded-md p-2.5 flex flex-wrap items-center gap-2"
          >
            <button
              type="button"
              data-testid="editor-copy-code-btn"
              onClick={handleCopyShareCode}
              className="ink-btn bg-[#FEF3C7] text-[#141418] text-xs font-bold px-2.5 py-1.5 rounded flex items-center gap-1 cursor-pointer shrink-0"
            >
              {copiedMapCode ? <Check className="w-3.5 h-3.5 text-[#16A34A]" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedMapCode ? 'Copié' : 'Copier le code de cette map'}</span>
            </button>
            <div className="flex-1 min-w-[220px] flex items-center gap-1.5">
              <input
                type="text"
                value={importCode}
                onChange={(e) => setImportCode(e.target.value)}
                placeholder="Coller un code SRMAP1:..."
                aria-label="Importer un code de carte"
                className="flex-1 bg-[#EAE5DA] border-2 border-[#141418] rounded px-2 py-1 text-xs font-mono-num text-[#141418]"
              />
              <button
                type="button"
                data-testid="editor-import-code-btn"
                disabled={!importCode.trim()}
                onClick={handleImportMapCode}
                className="ink-btn bg-[#141418] text-[#FAF7F0] disabled:opacity-45 text-xs font-bold px-3 py-1.5 rounded flex items-center gap-1 cursor-pointer shrink-0"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Importer</span>
              </button>
            </div>
          </div>
        )}

        {/* Tool Palette */}
        <div className="flex flex-wrap items-center gap-1.5">
          {TOOL_LIST.map((t) => {
            const active = tool === t.id;
            return (
              <button
                key={t.id}
                type="button"
                data-editor-tool={t.id}
                onClick={() => setTool(t.id)}
                className={`px-2.5 py-1.5 text-xs font-bold rounded border-2 transition-colors cursor-pointer flex items-center gap-1.5 ${
                  active
                    ? 'bg-[#141418] text-[#FAF7F0] border-[#141418] shadow-[2px_2px_0_#E11D48]'
                    : 'bg-[#FAF7F0] text-[#141418] border-[#141418]/40 hover:border-[#141418]'
                }`}
              >
                {t.id === 'erase' ? (
                  <Eraser className="w-3.5 h-3.5 text-[#E11D48]" />
                ) : (
                  <span
                    className="w-2.5 h-2.5 rounded-xs border border-[#141418]"
                    style={{ backgroundColor: t.color }}
                  />
                )}
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Interactive Canvas Area */}
        <div className="relative flex-1 min-h-[210px] sm:min-h-[280px] border-2 border-[#141418] rounded-md overflow-hidden bg-[#F6F2E8]">
          <canvas
            ref={canvasRef}
            width={1120}
            height={620}
            onClick={handleCanvasClick}
            data-testid="editor-canvas"
            className="w-full h-full object-contain cursor-crosshair block"
          />
          <div className="absolute top-2 left-2 bg-[#FAF7F0]/90 border border-[#141418] rounded px-2 py-0.5 text-[11px] font-bold text-[#141418] pointer-events-none">
            Clique sur la grille pour placer · {map.items.length} objets
          </div>
          {!map.isArena && (
            <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex items-center gap-1.5 bg-[#FAF7F0]/95 border-2 border-[#141418] rounded-md px-2 py-1">
              <button
                type="button"
                aria-label="Défiler à gauche"
                onClick={() => setScrollX((x) => Math.max(0, x - 360))}
                className="p-1 hover:bg-[#EAE5DA] rounded cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-[11px] font-mono-num font-bold text-[#141418]">
                Zone {scrollX}px — {scrollX + VIEW_W}px
              </span>
              <button
                type="button"
                aria-label="Défiler à droite"
                onClick={() => setScrollX((x) => Math.min(maxScrollX, x + 360))}
                className="p-1 hover:bg-[#EAE5DA] rounded cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        {/* Saved Maps + Actions Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setMap(createStarterCustomMap(map.isArena))}
              className="px-2.5 py-1.5 text-xs font-bold bg-[#EAE5DA] hover:bg-[#DFD9CB] border-2 border-[#141418] rounded cursor-pointer flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              Nouvelle
            </button>
            {savedMaps.slice(0, 4).map((m) => (
              <div
                key={m.id}
                className={`flex items-center rounded border-2 border-[#141418] overflow-hidden ${
                  m.id === map.id ? 'bg-[#FEF3C7]' : 'bg-[#FAF7F0]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setMap(m)}
                  className="px-2 py-1 text-[11px] font-bold text-[#141418] cursor-pointer max-w-[110px] truncate"
                >
                  {m.name}
                </button>
                <button
                  type="button"
                  aria-label={`Supprimer ${m.name}`}
                  onClick={() => handleDeleteSaved(m.id)}
                  className="px-1.5 py-1 text-[#DC2626] hover:bg-[#FFE4E6] border-l border-[#141418]/25 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>

          <div className="flex items-center gap-2 ml-auto">
            {saveNotice && (
              <span className="text-xs font-extrabold text-[#16A34A]">{saveNotice}</span>
            )}
            <button
              type="button"
              onClick={() => setMap((prev) => ({ ...prev, items: createStarterCustomMap(prev.isArena).items }))}
              className="ink-btn bg-[#EAE5DA] text-[#141418] font-bold text-xs px-3 py-2 rounded-md flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Base
            </button>
            <button
              type="button"
              data-testid="editor-save-btn"
              onClick={handleSave}
              className="ink-btn bg-[#FAF7F0] text-[#141418] font-bold text-xs sm:text-sm px-3.5 py-2 rounded-md flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              Sauvegarder
            </button>
            <button
              type="button"
              data-testid="editor-play-btn"
              onClick={handlePlay}
              className="ink-btn bg-[#E11D48] hover:bg-[#BE123C] text-[#FAF7F0] font-display font-extrabold text-xs sm:text-sm px-4 py-2 rounded-md flex items-center gap-1.5 cursor-pointer"
            >
              <Play className="w-4 h-4" />
              Jouer cette map
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
