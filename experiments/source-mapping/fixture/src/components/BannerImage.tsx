import React from 'react';

export function BannerImage({ src }: { src: string }) {
  // Identical structure to ProfileImage
  return <img className="ambiguous-image" src={src} />;
}
