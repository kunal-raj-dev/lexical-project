import React from 'react';

export function SecondaryButton({ icon }: { icon: string }) {
  return (
    <div className="btn-wrapper secondary-wrapper">
      {/* Missing aria-label for icon button */}
      <button className="btn-secondary">
        <i className={`icon-${icon}`} />
      </button>
    </div>
  );
}
