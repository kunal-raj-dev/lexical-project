import React from "react";

export function IconButton({ icon }: { icon: React.ReactNode }) {
  return (
    <button className="icon-button">
      {icon}
    </button>
  );
}
