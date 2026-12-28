import { useEffect, useState } from 'react';
import JsBarcode from 'jsbarcode';

interface BarcodeDisplayProps {
  value: string;
  height?: number;
  width?: number;
  showValue?: boolean;
  className?: string;
}

function resolveJsBarcode(): typeof JsBarcode | null {
  if (typeof JsBarcode === 'function') return JsBarcode;
  const mod = JsBarcode as unknown as { default?: typeof JsBarcode };
  if (mod && typeof mod.default === 'function') return mod.default;
  return null;
}

export function BarcodeDisplay({
  value,
  height = 64,
  width = 2,
  showValue = true,
  className = '',
}: BarcodeDisplayProps) {
  const [imgUrl, setImgUrl] = useState<string>('');
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setImgUrl('');
    setFailed(false);
    if (!value) return;

    const barcodeFn = resolveJsBarcode();
    if (!barcodeFn) {
      setFailed(true);
      return;
    }

    try {
      const canvas = document.createElement('canvas');
      barcodeFn(canvas, value, {
        format: 'CODE128',
        lineColor: '#000000',
        background: '#FFFFFF',
        width: Math.max(2, width * 1.5),
        height: Math.max(60, height * 1.5),
        displayValue: showValue,
        font: 'monospace',
        fontSize: 20,
        textMargin: 8,
        margin: 12,
      });
      const url = canvas.toDataURL('image/png');
      if (url && url.startsWith('data:image/png;base64,')) {
        setImgUrl(url);
      } else {
        setFailed(true);
      }
    } catch {
      // Fallback: try SVG serializer if canvas export fails
      try {
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        barcodeFn(svg, value, {
          format: 'CODE128',
          lineColor: '#000000',
          background: '#FFFFFF',
          width,
          height,
          displayValue: showValue,
          font: 'monospace',
          fontSize: 14,
          textMargin: 6,
          margin: 8,
        });
        const serialized = new XMLSerializer().serializeToString(svg);
        setImgUrl(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(serialized)}`);
      } catch {
        setFailed(true);
      }
    }
  }, [value, height, width, showValue]);

  return (
    <div
      className={`w-full max-w-full flex items-center justify-center bg-white rounded-lg overflow-hidden ${className}`}
    >
      {imgUrl ? (
        <img
          src={imgUrl}
          alt={`Barcode pesanan ${value}`}
          className="block max-w-full h-auto"
          style={{
            display: 'block',
            maxWidth: '100%',
            height: 'auto',
            maxHeight: showValue ? height + 36 : height + 20,
          }}
        />
      ) : failed ? (
        <div className="px-4 py-3 text-center font-mono text-sm font-bold tracking-widest text-[#171717] border border-dashed border-[#A8A29E] rounded-md">
          {value}
        </div>
      ) : (
        <div
          className="flex items-center justify-center px-4 py-3 text-xs font-mono text-[#78716C]"
          style={{ minHeight: height + 16 }}
        >
          {value}
        </div>
      )}
    </div>
  );
}
