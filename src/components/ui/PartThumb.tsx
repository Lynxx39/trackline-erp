import { useState } from 'react';
import { Package } from 'lucide-react';

export function PartThumb({
  src,
  alt,
  sizeClass = 'h-11 w-11',
}: {
  src?: string;
  alt: string;
  sizeClass?: string;
}) {
  const [broken, setBroken] = useState(false);

  if (!src || broken) {
    return (
      <div
        className={`flex ${sizeClass} shrink-0 items-center justify-center rounded-xl border border-line bg-subtle text-ink-2`}
      >
        <Package className="h-5 w-5" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      width={44}
      height={44}
      onError={() => setBroken(true)}
      className={`${sizeClass} shrink-0 rounded-xl border border-line bg-subtle object-cover`}
    />
  );
}
