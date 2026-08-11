import React from 'react';

export function ProfileImage({ src }: { src: string }) {
  // Identical structure to BannerImage
  return <img className="ambiguous-image" src={src} />;
}
