import React, { useEffect } from 'react';
import { LogOut } from 'lucide-react';

interface VeloOsOverlayProps {
  onExit: () => void;
}

const VELO_OS_URL = 'https://lucasmccheese.github.io/VeloOS/';

export const VeloOsOverlay: React.FC<VeloOsOverlayProps> = ({ onExit }) => {
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="VeloOS"
      data-testid="veloos-overlay"
      className="fixed inset-0 z-[120] bg-black"
    >
      <iframe
        src={VELO_OS_URL}
        title="VeloOS"
        className="w-full h-full border-0 bg-black block"
        allow="fullscreen; autoplay; clipboard-read; clipboard-write"
        allowFullScreen
      />

      <button
        type="button"
        onClick={onExit}
        aria-label="Exit OS"
        className="vh-control fixed bottom-4 right-4 z-10 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/15 bg-[#0B0E14]/85 backdrop-blur-md text-xs font-semibold text-white shadow-lg hover:border-[var(--accent)] hover:bg-[#121722]"
      >
        <LogOut className="w-3.5 h-3.5 text-[var(--accent)]" />
        Exit OS
      </button>
    </div>
  );
};
