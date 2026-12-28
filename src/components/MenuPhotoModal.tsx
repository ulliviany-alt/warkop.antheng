import { X, ExternalLink } from 'lucide-react';
import { OUTLET_INFO } from '../data/menu';

interface MenuPhotoModalProps {
  open: boolean;
  onClose: () => void;
}

export function MenuPhotoModal({ open, onClose }: MenuPhotoModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Foto Menu Asli Warkop Antheng"
    >
      <div
        className="relative max-w-4xl w-full bg-white rounded-xl overflow-hidden border border-[#E5E5E0]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#E5E5E0]">
          <div>
            <h3 className="font-display font-bold text-base text-[#171717]">
              Daftar Menu Asli — {OUTLET_INFO.name}
            </h3>
            <p className="text-xs text-[#57534E]">{OUTLET_INFO.branch}</p>
          </div>
          <div className="flex items-center gap-2">
            <a
              href={OUTLET_INFO.googleLink}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#171717] border border-[#E5E5E0] rounded-lg hover:bg-[#F8F8F5] transition-colors whitespace-nowrap"
            >
              Google Maps
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
            <button
              onClick={onClose}
              aria-label="Tutup"
              className="p-2 text-[#57534E] hover:text-[#171717] hover:bg-[#F8F8F5] rounded-lg transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
        <div className="bg-[#171717] p-3 flex items-center justify-center max-h-[80vh] overflow-auto">
          <img
            src={OUTLET_INFO.menuPhotoUrl}
            alt="Foto daftar menu asli Warkop Antheng Jombang"
            referrerPolicy="no-referrer"
            className="max-w-full max-h-[75vh] w-auto h-auto rounded-lg object-contain"
          />
        </div>
      </div>
    </div>
  );
}
