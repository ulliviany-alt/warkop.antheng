import { useEffect, useRef, useState } from 'react';
import { QRCodeCanvas, QRCodeSVG } from 'qrcode.react';

interface QrCodeBoxProps {
  value: string;
  size?: number;
  level?: 'L' | 'M' | 'Q' | 'H';
  alt?: string;
  className?: string;
}

export function QrCodeBox({
  value,
  size = 200,
  level = 'M',
  alt = 'Kode QR Pesanan',
  className = '',
}: QrCodeBoxProps) {
  const hiddenWrapRef = useRef<HTMLDivElement | null>(null);
  const [dataUrl, setDataUrl] = useState<string>('');
  const [canvasFailed, setCanvasFailed] = useState(false);

  const renderSize = Math.max(240, Math.round(size * 2));

  useEffect(() => {
    setDataUrl('');
    setCanvasFailed(false);
    if (!value) return;

    const rafId = window.requestAnimationFrame(() => {
      try {
        const canvas = hiddenWrapRef.current?.querySelector('canvas');
        if (!canvas) {
          setCanvasFailed(true);
          return;
        }
        const url = canvas.toDataURL('image/png');
        if (url && url.startsWith('data:image/png;base64,')) {
          setDataUrl(url);
        } else {
          setCanvasFailed(true);
        }
      } catch {
        setCanvasFailed(true);
      }
    });

    return () => window.cancelAnimationFrame(rafId);
  }, [value, renderSize, level]);

  if (!value) return null;

  return (
    <div
      className={`inline-flex items-center justify-center bg-white ${className}`}
      style={{ width: size, height: size, minWidth: size, minHeight: size }}
    >
      {/* Hidden high-DPI QRCodeCanvas exported to PNG <img> for reliable mobile rendering & printing */}
      <div
        ref={hiddenWrapRef}
        aria-hidden="true"
        style={{
          position: 'fixed',
          left: -9999,
          top: -9999,
          width: renderSize,
          height: renderSize,
          pointerEvents: 'none',
          opacity: 0,
        }}
      >
        <QRCodeCanvas
          value={value}
          size={renderSize}
          level={level}
          marginSize={2}
          bgColor="#FFFFFF"
          fgColor="#000000"
        />
      </div>

      {dataUrl ? (
        <img
          src={dataUrl}
          width={size}
          height={size}
          alt={alt}
          style={{
            width: size,
            height: size,
            display: 'block',
            imageRendering: 'pixelated',
          }}
        />
      ) : (
        /* Instant fallback while canvas exports (or if canvas fails) */
        <QRCodeSVG
          value={value}
          size={size}
          level={level}
          marginSize={2}
          bgColor="#FFFFFF"
          fgColor="#000000"
          style={{
            width: size,
            height: size,
            display: 'block',
          }}
          aria-label={canvasFailed ? alt : undefined}
        />
      )}
    </div>
  );
}
