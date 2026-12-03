import { ImageOff } from 'lucide-react';

interface BagArtPreviewProps {
  artUrl?: string;
  artVersion?: number;
  clientName: string;
  dimensions: string;
  printColors: string;
}

export function BagArtPreview({
  artUrl,
  artVersion = 1,
  clientName,
  dimensions,
  printColors,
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
      <div className="p-4 flex items-center justify-center bg-slate-100/70">
        <img
          src={artUrl}
          alt={`Arte v${artVersion} - ${clientName}`}
          className="max-h-72 w-auto rounded-lg object-contain shadow-sm"
        />
      </div>
    </div>
  );
}
