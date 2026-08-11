import React from "react";
import { IconButton } from "./components/IconButton";

export function App() {
  return (
    <div className="app-container">
      <header className="header-nav">
        <IconButton icon={<span className="icon">☰</span>} />
      </header>
    </div>
  );
}
