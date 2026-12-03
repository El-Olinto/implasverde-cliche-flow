import { ImageOff, ZoomIn, AlertCircle } from 'lucide-react';

interface BagArtPreviewProps {
  artUrl?: string;
  artVersion?: number;
  clientName: string;
  dimensions: string;
  printColors: string;
  openAnnotationsCount?: number;
  onInspect?: () => void;
}

export function BagArtPreview({
  artUrl,
  artVersion = 1,
  clientName,
  dimensions,
  printColors,
  openAnnotationsCount = 0,
  onInspect,
}: BagArtPreviewProps) {
  if (!artUrl) {
    return (
      <div className="flex flex-col items-center justify-center h-64 rounded-xl border-2 border-dashed border-slate-200 bg-slate-50 text-slate-400 p-6 text-center">
        <ImageOff className="w-10 h-10 mb-2 text-slate-300" />
        <p className="text-sm font-medium text-slate-500">Nenhuma arte anexada ainda</p>
        <p className="text-xs text-slate-400 mt-1">
          O Design irá anexar o layout v{artVersion} para {clientName}.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-sm">
      <div className="flex items-center justify-between px-3 py-2 bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
        <span className="font-semibold text-slate-700">Preview da Arte — Versão v{artVersion}</span>
        <span>
          {dimensions} • {printColors}
        </span>
      </div>
      <div
        onClick={onInspect}
        className={`p-4 flex items-center justify-center bg-slate-100/70 relative group ${
          onInspect ? 'cursor-pointer' : ''
        }`}
      >
        <img
          src={artUrl}
          alt={`Arte v${artVersion} - ${clientName}`}
          className="max-h-72 w-auto rounded-lg object-contain shadow-sm transition-transform group-hover:scale-[1.01]"
        />
        {onInspect && (
          <div className="absolute inset-0 bg-slate-900/0 group-hover:bg-slate-900/20 transition-colors flex items-center justify-center">
            <span className="opacity-0 group-hover:opacity-100 transition-opacity inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-slate-900/90 text-white text-xs font-bold shadow-lg">
              <ZoomIn className="w-3.5 h-3.5" /> Clique para Inspecionar / Zoom
            </span>
          </div>
        )}
      </div>
      {onInspect && (
        <div className="px-3 py-2 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onInspect}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#0E3801] hover:bg-[#064C26] text-white text-xs font-bold cursor-pointer"
          >
            <ZoomIn className="w-3.5 h-3.5" /> Inspecionar / Zoom & Erros
          </button>
          {openAnnotationsCount > 0 && (
            <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-700">
              <AlertCircle className="w-3 h-3" /> {openAnnotationsCount} ponto(s)
            </span>
          )}
        </div>
      )}
    </div>
  );
}
