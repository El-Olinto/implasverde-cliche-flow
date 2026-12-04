import { useEffect, useRef, useState } from 'react';
import {
  X,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Grid,
  MapPin,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  Check,
  RotateCcw,
  Move,
  FileImage,
  Columns2,
} from 'lucide-react';
import { api, formatDateTime } from '../api';
import { useAuth } from '../context/AuthContext';
import type { AnnotationSeverity, ArtAnnotation, Order } from '../types';

type BgMode = 'white' | 'checker' | 'dark' | 'implasverde';

interface ArtworkInspectorModalProps {
  order: Order;
  onClose: () => void;
  onAnnotationsUpdated?: (annotations: ArtAnnotation[]) => void;
  allowAnnotations?: boolean;
}

function formatBytes(bytes?: number | null): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function ArtworkInspectorModal({
  order,
  onClose,
  onAnnotationsUpdated,
  allowAnnotations = true,
}: ArtworkInspectorModalProps) {
  const { user } = useAuth();
  const canAnnotate = allowAnnotations && Boolean(user);
  const canResolve = canAnnotate && user ? ['DESIGN', 'GESTOR', 'DEV'].includes(user.role) : false;

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const panStartRef = useRef({ x: 0, y: 0, panX: 0, panY: 0 });

  const [bgMode, setBgMode] = useState<BgMode>('checker');
  const [showGrid, setShowGrid] = useState(false);
  const [pinMode, setPinMode] = useState(false);

  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number } | null>(null);
  const [annotations, setAnnotations] = useState<ArtAnnotation[]>(order.art_annotations || []);
  const [selectedPinId, setSelectedPinId] = useState<string | null>(null);

  // Pending new pin state
  const [pendingPin, setPendingPin] = useState<{ xPercent: number; yPercent: number } | null>(null);
  const [pinComment, setPinComment] = useState('');
  const [pinSeverity, setPinSeverity] = useState<AnnotationSeverity>('erro');
  const [savingPin, setSavingPin] = useState(false);
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [error, setError] = useState('');

  const imgRef = useRef<HTMLImageElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);

  const artHistory = order.art_history || [];
  const hasMultipleVersions = artHistory.length >= 2;
  const [selectedVersion, setSelectedVersion] = useState<number>(order.art_version);
  const [compareMode, setCompareMode] = useState(false);
  const [compareLeftVersion, setCompareLeftVersion] = useState<number>(() =>
    artHistory.length >= 2 ? artHistory[artHistory.length - 2].version : order.art_version
  );
  const [compareRightVersion, setCompareRightVersion] = useState<number>(() =>
    artHistory.length >= 1 ? artHistory[artHistory.length - 1].version : order.art_version
  );

  const selectedHistoryItem = artHistory.find((h) => h.version === selectedVersion);
  const defaultArtSrc = order.art_preview_url || order.art_url || '';
  const artSrc = selectedHistoryItem?.url || defaultArtSrc;

  const leftCompareItem = artHistory.find((h) => h.version === compareLeftVersion);
  const rightCompareItem = artHistory.find((h) => h.version === compareRightVersion);

  const isSvg =
    selectedHistoryItem?.mimeType === 'image/svg+xml' ||
    order.art_metadata?.mimeType === 'image/svg+xml' ||
    artSrc.toLowerCase().includes('.svg');

  useEffect(() => {
    setAnnotations(order.art_annotations || []);
  }, [order.art_annotations]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        if (pendingPin) {
          setPendingPin(null);
        } else {
          onClose();
        }
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, pendingPin]);

  function clampZoom(val: number) {
    return Math.min(4, Math.max(0.25, Math.round(val * 100) / 100));
  }

  function handleFit() {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }

  function handleWheel(e: React.WheelEvent) {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.15 : -0.15;
    setZoom((prev) => clampZoom(prev + delta));
  }

  function handleMouseDown(e: React.MouseEvent) {
    if (pinMode) return;
    if (e.button !== 0) return;
    setIsPanning(true);
    panStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      panX: pan.x,
      panY: pan.y,
    };
  }

  function handleMouseMove(e: React.MouseEvent) {
    if (!isPanning) return;
    const dx = e.clientX - panStartRef.current.x;
    const dy = e.clientY - panStartRef.current.y;
    setPan({
      x: panStartRef.current.panX + dx,
      y: panStartRef.current.panY + dy,
    });
  }

  function handleMouseUp() {
    setIsPanning(false);
  }

  function handleTouchStart(e: React.TouchEvent) {
    if (pinMode) return;
    if (e.touches.length !== 1) return;
    const touch = e.touches[0];
    setIsPanning(true);
    panStartRef.current = {
      x: touch.clientX,
      y: touch.clientY,
      panX: pan.x,
      panY: pan.y,
    };
  }

  function handleTouchMove(e: React.TouchEvent) {
    if (!isPanning || e.touches.length !== 1) return;
    const touch = e.touches[0];
    const dx = touch.clientX - panStartRef.current.x;
    const dy = touch.clientY - panStartRef.current.y;
    setPan({
      x: panStartRef.current.panX + dx,
      y: panStartRef.current.panY + dy,
    });
  }

  function handleTouchEnd() {
    setIsPanning(false);
  }

  function handleArtClick(e: React.MouseEvent) {
    if (!canAnnotate || !pinMode || !imgRef.current) return;
    e.stopPropagation();
    const rect = imgRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const xPercent = Math.min(100, Math.max(0, ((e.clientX - rect.left) / rect.width) * 100));
    const yPercent = Math.min(100, Math.max(0, ((e.clientY - rect.top) / rect.height) * 100));
    setPendingPin({
      xPercent: Math.round(xPercent * 10) / 10,
      yPercent: Math.round(yPercent * 10) / 10,
    });
    setPinComment('');
    setPinSeverity('erro');
    setError('');
  }

  async function handleSavePin(e: React.FormEvent) {
    e.preventDefault();
    if (!pendingPin) return;
    const trimmed = pinComment.trim();
    if (!trimmed) {
      setError('Descreva o erro ou ajuste encontrado neste ponto.');
      return;
    }
    setSavingPin(true);
    setError('');
    try {
      const res = await api.addAnnotation(order.id, {
        xPercent: pendingPin.xPercent,
        yPercent: pendingPin.yPercent,
        comment: trimmed,
        severity: pinSeverity,
      });
      setAnnotations(res.annotations);
      onAnnotationsUpdated?.(res.annotations);
      setSelectedPinId(res.annotation.id);
      setPendingPin(null);
      setPinComment('');
    } catch (err: any) {
      setError(err.message || 'Erro ao salvar marcador.');
    } finally {
      setSavingPin(false);
    }
  }

  async function handleToggleResolve(ann: ArtAnnotation) {
    setResolvingId(ann.id);
    setError('');
    try {
      const res = await api.resolveAnnotation(order.id, ann.id, !ann.resolved);
      setAnnotations(res.annotations);
      onAnnotationsUpdated?.(res.annotations);
    } catch (err: any) {
      setError(err.message || 'Erro ao atualizar marcador.');
    } finally {
      setResolvingId(null);
    }
  }

  const openCount = annotations.filter((a) => !a.resolved).length;

  const bgStyle: Record<BgMode, React.CSSProperties> = {
    white: { backgroundColor: '#FFFFFF' },
    checker: {
      backgroundColor: '#e2e8f0',
      backgroundImage:
        'linear-gradient(45deg, #cbd5e1 25%, transparent 25%), linear-gradient(-45deg, #cbd5e1 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #cbd5e1 75%), linear-gradient(-45deg, transparent 75%, #cbd5e1 75%)',
      backgroundSize: '20px 20px',
      backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px',
    },
    dark: { backgroundColor: '#0F172A' },
    implasverde: { backgroundColor: '#009C3B' },
  };

  function renderPreflightBadge() {
    if (!naturalSize) return null;
    const { w, h } = naturalSize;
    const sizeText = order.art_metadata?.sizeBytes ? ` • ${formatBytes(order.art_metadata.sizeBytes)}` : '';
    if (isSvg) {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-xs font-semibold">
          <CheckCircle2 className="w-3.5 h-3.5" />
          Vetor SVG (Escala Infinita){sizeText}
        </span>
      );
    }
    const isHighRes = Math.max(w, h) >= 1000;
    if (isHighRes) {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-xs font-semibold">
          <CheckCircle2 className="w-3.5 h-3.5" />
          Alta Resolução OK ({w}×{h}px{sizeText})
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/20 border border-amber-400/50 text-amber-300 text-xs font-semibold">
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
        Alerta: baixa resolução (&lt; 1000px) pode perder nitidez no clichê ({w}×{h}px{sizeText})
      </span>
    );
  }

  return (
    <div className="fixed inset-0 z-[60] h-[100dvh] bg-[#08140B]/95 text-[#F2F7F3] flex flex-col overflow-hidden">
      {/* Top Header */}
      <div className="px-3 sm:px-6 py-3 bg-[#0F2414] border-b border-[#1D3B24] flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-3 flex-wrap">
          <span className="text-xs font-extrabold px-2.5 py-1 rounded-full bg-[#009C3B] text-white">
            {order.code} • v{order.art_version}
          </span>
          <div>
            <h2 className="text-sm font-bold text-white leading-tight">{order.client_name}</h2>
            <p className="text-[11px] text-slate-400">
              {order.dimensions} • {order.print_colors}
              {order.art_metadata?.filename ? ` • ${order.art_metadata.filename}` : ''}
            </p>
          </div>
          {renderPreflightBadge()}
        </div>

        <button
          onClick={onClose}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold cursor-pointer"
        >
          <X className="w-4 h-4" /> Fechar Inspetor
        </button>
      </div>

      {/* Toolbar */}
      <div className="px-3 sm:px-6 py-2 bg-[#0F2414]/80 border-b border-[#1D3B24] flex items-center gap-3 overflow-x-auto no-scrollbar sm:flex-wrap sm:justify-between shrink-0">
        {/* Zoom controls */}
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setZoom((z) => clampZoom(z - 0.25))}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
            title="Diminuir Zoom"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <span className="w-14 text-center text-xs font-mono font-bold text-white">
            {Math.round(zoom * 100)}%
          </span>
          <button
            onClick={() => setZoom((z) => clampZoom(z + 0.25))}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
            title="Aumentar Zoom"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            onClick={() => setZoom(1)}
            className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 cursor-pointer"
          >
            100%
          </button>
          <button
            onClick={handleFit}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5" /> Ajustar
          </button>
        </div>

        {/* Background switcher */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-[11px] text-slate-400 mr-1">Fundo:</span>
          {(
            [
              { id: 'white', label: 'Branco', swatch: 'bg-white border-slate-400' },
              { id: 'checker', label: 'Quadriculado', swatch: 'bg-slate-300 border-slate-400' },
              { id: 'dark', label: 'Escuro', swatch: 'bg-slate-950 border-slate-600' },
              { id: 'implasverde', label: 'Verde Implasverde', swatch: 'bg-[#009C3B] border-emerald-300' },
            ] as const
          ).map((bg) => (
            <button
              key={bg.id}
              onClick={() => setBgMode(bg.id)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                bgMode === bg.id
                  ? 'bg-slate-700 border-[#99F90C] text-white'
                  : 'bg-slate-800/80 border-slate-700 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <span className={`w-2.5 h-2.5 rounded-full border ${bg.swatch}`} />
              {bg.label}
            </button>
          ))}
        </div>

        {/* Grid & Pin Tools */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowGrid((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
              showGrid
                ? 'bg-sky-500/20 border-sky-400 text-sky-300'
                : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
            }`}
          >
            <Grid className="w-3.5 h-3.5" /> Grade & Margem
          </button>

          {artHistory.length > 0 && (
            <select
              value={selectedVersion}
              onChange={(e) => {
                setSelectedVersion(Number(e.target.value));
                setCompareMode(false);
              }}
              aria-label="Selecionar versão da arte"
              className="px-3 py-1.5 rounded-full bg-slate-800 border border-slate-700 text-slate-200 text-xs font-bold cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#99F90C]"
            >
              {artHistory.map((h) => (
                <option key={h.version} value={h.version}>
                  Versão v{h.version} {h.version === order.art_version ? '(Atual)' : ''}
                </option>
              ))}
            </select>
          )}

          {hasMultipleVersions && (
            <button
              type="button"
              onClick={() => setCompareMode((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                compareMode
                  ? 'bg-[#99F90C] border-[#99F90C] text-[#0E3801]'
                  : 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
              }`}
            >
              <Columns2 className="w-3.5 h-3.5" />
              {compareMode ? 'Sair da Comparação' : 'Comparar Versões'}
            </button>
          )}

          {canAnnotate && (
            <button
              onClick={() => {
                setPinMode((v) => !v);
                setPendingPin(null);
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                pinMode
                  ? 'bg-rose-600 border-rose-400 text-white shadow-lg shadow-rose-600/30'
                  : 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
              }`}
            >
              <MapPin className="w-3.5 h-3.5" />
              {pinMode ? 'Modo Marcação Ativo (Clique na Arte)' : 'Marcar Erro/Ponto'}
            </button>
          )}
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
        {compareMode && hasMultipleVersions ? (
          <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-3 p-4 overflow-y-auto bg-[#08140B]">
            {[
              {
                label: 'Versão A (Anterior)',
                version: compareLeftVersion,
                setVersion: setCompareLeftVersion,
                item: leftCompareItem,
              },
              {
                label: 'Versão B (Comparada)',
                version: compareRightVersion,
                setVersion: setCompareRightVersion,
                item: rightCompareItem,
              },
            ].map((pane, idx) => (
              <div
                key={idx}
                className="flex flex-col rounded-2xl border border-[#1D3B24] bg-[#0F2414] overflow-hidden"
              >
                <div className="px-4 py-2.5 border-b border-[#1D3B24] flex items-center justify-between gap-2 bg-[#08140B]">
                  <span className="text-xs font-bold text-[#99F90C]">{pane.label}</span>
                  <select
                    value={pane.version}
                    onChange={(e) => pane.setVersion(Number(e.target.value))}
                    className="px-3 py-1 rounded-full bg-[#142E19] border border-[#1D3B24] text-xs font-bold text-[#F2F7F3]"
                  >
                    {artHistory.map((h) => (
                      <option key={h.version} value={h.version}>
                        v{h.version} — {h.filename}
                      </option>
                    ))}
                  </select>
                </div>
                <div
                  className="flex-1 min-h-[280px] p-4 flex items-center justify-center"
                  style={bgStyle[bgMode]}
                >
                  <img
                    src={pane.item?.url || defaultArtSrc}
                    alt={`Versão v${pane.version}`}
                    className="max-h-[62vh] w-auto object-contain rounded-lg shadow-xl"
                  />
                </div>
                {pane.item && (
                  <div className="px-4 py-2 border-t border-[#1D3B24] text-[11px] text-[#9DB8A3] flex items-center justify-between">
                    <span className="truncate">{pane.item.filename}</span>
                    <span>{formatDateTime(pane.item.uploaded_at)}</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
        /* Canvas Viewport */
        <div
          ref={viewportRef}
          onWheel={handleWheel}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          className={`flex-1 relative overflow-hidden flex items-center justify-center select-none ${
            pinMode ? 'cursor-crosshair' : isPanning ? 'cursor-grabbing touch-none' : 'cursor-grab touch-none'
          }`}
          style={bgStyle[bgMode]}
        >
          {/* Hint bar */}
          <div className="absolute bottom-3 left-3 z-20 px-3 py-1.5 rounded-full bg-slate-950/75 backdrop-blur-xs text-[11px] text-slate-300 flex items-center gap-2 pointer-events-none">
            <Move className="w-3.5 h-3.5 text-slate-400" />
            {pinMode
              ? 'Clique em qualquer ponto da arte para adicionar um marcador de erro/ajuste.'
              : 'Roda do mouse: zoom (25%–400%) • Arraste para mover'}
          </div>

          <div
            style={{
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
              transformOrigin: 'center center',
            }}
            className="relative inline-block transition-transform duration-75"
          >
            <img
              ref={imgRef}
              src={artSrc}
              alt={`Arte v${order.art_version} - ${order.client_name}`}
              draggable={false}
              onClick={handleArtClick}
              onLoad={(e) => {
                const target = e.currentTarget;
                setNaturalSize({ w: target.naturalWidth, h: target.naturalHeight });
              }}
              className="max-h-[76vh] max-w-[80vw] w-auto object-contain shadow-2xl rounded-sm"
            />

            {/* Print Safe-Margin & Rule-of-Thirds Overlay */}
            {showGrid && (
              <div className="absolute inset-0 pointer-events-none">
                {/* Rule of thirds */}
                <div className="absolute left-1/3 top-0 bottom-0 w-px bg-sky-400/50" />
                <div className="absolute left-2/3 top-0 bottom-0 w-px bg-sky-400/50" />
                <div className="absolute top-1/3 left-0 right-0 h-px bg-sky-400/50" />
                <div className="absolute top-2/3 left-0 right-0 h-px bg-sky-400/50" />
                {/* Center crosshair */}
                <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-5 h-5 border border-sky-400/70 rounded-full" />
                {/* Safe Margin 8% */}
                <div className="absolute inset-[8%] border-2 border-dashed border-amber-400/80 rounded-xs">
                  <span className="absolute -top-5 left-1 px-1.5 py-0.5 rounded bg-amber-500/90 text-[9px] font-bold text-slate-950 uppercase">
                    Margem Segura Impressão (8%)
                  </span>
                </div>
              </div>
            )}

            {/* Existing Annotations Pins */}
            {annotations.map((ann) => {
              const isSelected = selectedPinId === ann.id;
              const pinColors = ann.resolved
                ? 'bg-slate-600 border-slate-300 text-slate-200 opacity-75'
                : ann.severity === 'erro'
                ? 'bg-rose-600 border-white text-white'
                : ann.severity === 'ajuste'
                ? 'bg-amber-500 border-white text-slate-950'
                : 'bg-emerald-500 border-white text-white';

              return (
                <button
                  key={ann.id}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedPinId(ann.id);
                  }}
                  style={{
                    left: `${ann.xPercent}%`,
                    top: `${ann.yPercent}%`,
                    transform: `translate(-50%, -50%) scale(${1 / zoom})`,
                  }}
                  title={`#${ann.number}: ${ann.comment}`}
                  className={`absolute z-10 w-7 h-7 rounded-full border-2 font-extrabold text-[11px] flex items-center justify-center shadow-lg transition-transform cursor-pointer ${pinColors} ${
                    isSelected ? 'ring-4 ring-[#99F90C] scale-110' : 'hover:scale-110'
                  }`}
                >
                  {ann.resolved ? <Check className="w-3.5 h-3.5" /> : ann.number}
                </button>
              );
            })}

            {/* Pending Pin Marker */}
            {pendingPin && (
              <div
                style={{
                  left: `${pendingPin.xPercent}%`,
                  top: `${pendingPin.yPercent}%`,
                  transform: `translate(-50%, -50%) scale(${1 / zoom})`,
                }}
                className="absolute z-20 w-7 h-7 rounded-full border-2 border-white bg-[#99F90C] text-[#0E3801] font-extrabold text-xs flex items-center justify-center shadow-xl animate-pulse"
              >
                +
              </div>
            )}
          </div>
        </div>
        )}

        {/* Right Side Panel: Annotations & History */}
        <div className="w-full lg:w-96 bg-slate-900 border-t lg:border-t-0 lg:border-l border-slate-800 flex flex-col max-h-[38vh] lg:max-h-none">
          <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-rose-400" />
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-200">
                Pontos & Erros ({annotations.length})
              </h3>
            </div>
            {openCount > 0 ? (
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/30">
                {openCount} em aberto
              </span>
            ) : (
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                Tudo conferido
              </span>
            )}
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {error && (
              <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-300 text-xs">
                {error}
              </div>
            )}

            {/* New Pin Form */}
            {pendingPin && (
              <form
                onSubmit={handleSavePin}
                className="p-3.5 rounded-2xl bg-slate-800 border border-[#99F90C]/50 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#99F90C]">
                    Novo Marcador ({pendingPin.xPercent}%, {pendingPin.yPercent}%)
                  </span>
                  <button
                    type="button"
                    onClick={() => setPendingPin(null)}
                    className="text-xs text-slate-400 hover:text-white cursor-pointer"
                  >
                    Cancelar
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'erro', label: 'Erro', cls: 'bg-rose-600 text-white' },
                      { id: 'ajuste', label: 'Ajuste', cls: 'bg-amber-500 text-slate-950' },
                      { id: 'ok', label: 'OK', cls: 'bg-emerald-600 text-white' },
                    ] as const
                  ).map((sev) => (
                    <button
                      key={sev.id}
                      type="button"
                      onClick={() => setPinSeverity(sev.id)}
                      className={`py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                        pinSeverity === sev.id
                          ? `${sev.cls} border-white`
                          : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-white'
                      }`}
                    >
                      {sev.label}
                    </button>
                  ))}
                </div>

                <textarea
                  rows={2}
                  value={pinComment}
                  onChange={(e) => setPinComment(e.target.value)}
                  placeholder="Descreva o erro de texto, cor, sangria ou alinhamento..."
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-[#99F90C]"
                  autoFocus
                />

                <button
                  type="submit"
                  disabled={savingPin}
                  className="w-full py-2 rounded-full bg-[#009C3B] hover:bg-[#078735] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {savingPin ? 'Salvando...' : 'Salvar Marcador'}
                </button>
              </form>
            )}

            {annotations.length === 0 && !pendingPin ? (
              <div className="text-center py-8 text-xs text-slate-400 space-y-2">
                <AlertCircle className="w-8 h-8 mx-auto text-slate-600" />
                <p>Nenhum ponto marcado nesta arte.</p>
                <p className="text-[11px] text-slate-500">
                  {canAnnotate
                    ? 'Ative “Marcar Erro/Ponto” acima e clique na imagem para apontar ajustes.'
                    : 'Visualização de conferência em alta precisão (zoom, pan, grade e fundos).'}
                </p>
              </div>
            ) : (
              annotations.map((ann) => {
                const isSelected = selectedPinId === ann.id;
                const badge =
                  ann.severity === 'erro'
                    ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                    : ann.severity === 'ajuste'
                    ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                    : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40';

                return (
                  <div
                    key={ann.id}
                    onClick={() => setSelectedPinId(ann.id)}
                    className={`p-3 rounded-2xl border transition-colors cursor-pointer space-y-2 ${
                      isSelected
                        ? 'bg-slate-800 border-[#99F90C]/60'
                        : 'bg-slate-800/50 border-slate-800 hover:border-slate-700'
                    } ${ann.resolved ? 'opacity-65' : ''}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="w-5 h-5 rounded-full bg-slate-700 text-white text-[11px] font-extrabold flex items-center justify-center">
                          #{ann.number}
                        </span>
                        <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full border ${badge}`}>
                          {ann.severity}
                        </span>
                        {ann.resolved && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300">
                            Resolvido
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] text-slate-500 font-mono">v{ann.art_version}</span>
                    </div>

                    <p className="text-xs text-slate-200 leading-relaxed">{ann.comment}</p>

                    <div className="flex items-center justify-between gap-2 pt-1 text-[10px] text-slate-400">
                      <span>
                        {ann.author_name} ({ann.author_role}) • {formatDateTime(ann.created_at)}
                      </span>
                    </div>

                    {canResolve && (
                      <div className="pt-1">
                        <button
                          type="button"
                          disabled={resolvingId === ann.id}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleToggleResolve(ann);
                          }}
                          className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-bold cursor-pointer disabled:opacity-50 ${
                            ann.resolved
                              ? 'bg-slate-700 hover:bg-slate-600 text-slate-200'
                              : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                          }`}
                        >
                          {ann.resolved ? (
                            <>
                              <RotateCcw className="w-3 h-3" /> Reabrir Ponto
                            </>
                          ) : (
                            <>
                              <Check className="w-3 h-3" /> Marcar como Resolvido
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}

            {/* Art Version History */}
            {order.art_history && order.art_history.length > 0 && (
              <div className="pt-3 border-t border-slate-800 space-y-2">
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  <FileImage className="w-3.5 h-3.5" /> Histórico de Arquivos ({order.art_history.length})
                </div>
                <div className="space-y-1.5">
                  {[...order.art_history].reverse().map((item) => (
                    <div
                      key={`${item.version}-${item.uploaded_at}`}
                      className="px-3 py-2 rounded-xl bg-slate-800/60 border border-slate-800 text-[11px] flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-slate-200 truncate">
                          v{item.version} — {item.filename}
                        </div>
                        <div className="text-slate-400 text-[10px]">
                          {item.uploaded_by} • {formatBytes(item.sizeBytes)}
                        </div>
                      </div>
                      <span className="text-[10px] text-slate-500 shrink-0">
                        {formatDateTime(item.uploaded_at)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
