import React from 'react';

export function CardImage({ src, type }: { src: string, type: string }) {
  // Ambiguous case: two instances of this component will be rendered.
  // One for profile, one for banner.
  return (
    <div className={`card-wrapper wrapper-${type}`}>
      {/* Missing alt attribute, generic class name */}
      <img className="card-image" src={src} data-type={type} />
    </div>
  );
}
