import React from 'react';

export function ProductCard({ image, title }: { image: string, title: string }) {
  return (
    <div className="product-card" data-title={title}>
      {/* Intentionally missing alt attribute */}
      <img className="product-image" src={image} alt={title} />
      <h3>{title}</h3>
    </div>
  );
}
