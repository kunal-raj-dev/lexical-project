import React, { useState, useEffect } from 'react';
import { ShieldCheck, ArrowRight, Menu, X } from 'lucide-react';

interface NavbarProps {
  onNavigate: (path: string) => void;
  currentPath: string;
}

export const Navbar: React.FC<NavbarProps> = ({ onNavigate, currentPath }) => {
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 20);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    e.preventDefault();
    setMobileMenuOpen(false);
    if (href.startsWith('#')) {
      if (currentPath !== '/') {
        onNavigate('/');
        setTimeout(() => {
          const el = document.querySelector(href);
          el?.scrollIntoView({ behavior: 'smooth' });
        }, 100);
      } else {
        const el = document.querySelector(href);
        el?.scrollIntoView({ behavior: 'smooth' });
      }
    } else {
      onNavigate(href);
    }
  };

  return (
    <nav className={`sticky top-0 z-50 w-full transition-all duration-300 ${
      scrolled 
        ? 'bg-bg-card-solid/90 backdrop-blur-xl border-b border-border-subtle shadow-2xl py-3' 
        : 'bg-transparent py-5 border-b border-white/5'
    }`}>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between">
        {/* Brand Logo */}
        <a 
          href="/" 
          onClick={(e) => handleLinkClick(e, '/')}
          className="flex items-center gap-3 group focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-blue rounded-lg px-2 py-1"
        >
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-accent-teal to-accent-blue flex items-center justify-center shadow-lg shadow-accent-blue/20 group-hover:scale-105 transition-transform">
            <ShieldCheck className="w-5 h-5 text-white" />
          </div>
          <div className="flex flex-col">
            <span className="font-heading font-extrabold text-xl tracking-wider text-white uppercase">
              AccessiFix
            </span>
            <span className="text-[10px] tracking-widest uppercase text-accent-teal font-semibold -mt-1">
              Engineered Remediation
            </span>
          </div>
        </a>

        {/* Desktop Nav Links */}
        <ul className="hidden md:flex items-center gap-8 text-sm font-medium text-text-muted">
          <li>
            <a 
              href="#problem" 
              onClick={(e) => handleLinkClick(e, '#problem')}
              className="hover:text-white transition-colors py-1"
            >
              Problem
            </a>
          </li>
          <li>
            <a 
              href="#architecture" 
              onClick={(e) => handleLinkClick(e, '#architecture')}
              className="hover:text-white transition-colors py-1"
            >
              Architecture
            </a>
          </li>
          <li>
            <a 
              href="#features" 
              onClick={(e) => handleLinkClick(e, '#features')}
              className="hover:text-white transition-colors py-1"
            >
              Capabilities
            </a>
          </li>
          <li>
            <a 
              href="#trust" 
              onClick={(e) => handleLinkClick(e, '#trust')}
              className="hover:text-white transition-colors py-1"
            >
              Trust Model
            </a>
          </li>
        </ul>

        {/* Desktop Actions */}
        <div className="hidden md:flex items-center gap-4">
          <button 
            onClick={() => onNavigate('/app')}
            className="btn-neon text-xs sm:text-sm py-2 px-5"
          >
            <span>Open Developer Workspace</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {/* Mobile Hamburger Toggle */}
        <button
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
          className="md:hidden p-2 text-text-muted hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-blue rounded-lg"
        >
          {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </div>

      {/* Mobile Menu Dropdown */}
      {mobileMenuOpen && (
        <div className="md:hidden bg-bg-card-solid border-b border-border-subtle px-4 pt-4 pb-6 space-y-4 animate-in fade-in slide-in-from-top-4">
          <a 
            href="#problem" 
            onClick={(e) => handleLinkClick(e, '#problem')}
            className="block text-text-main font-medium py-2 border-b border-white/5"
          >
            Problem
          </a>
          <a 
            href="#architecture" 
            onClick={(e) => handleLinkClick(e, '#architecture')}
            className="block text-text-main font-medium py-2 border-b border-white/5"
          >
            Architecture
          </a>
          <a 
            href="#features" 
            onClick={(e) => handleLinkClick(e, '#features')}
            className="block text-text-main font-medium py-2 border-b border-white/5"
          >
            Capabilities
          </a>
          <a 
            href="#trust" 
            onClick={(e) => handleLinkClick(e, '#trust')}
            className="block text-text-main font-medium py-2 border-b border-white/5"
          >
            Trust Model
          </a>
          <button 
            onClick={() => {
              setMobileMenuOpen(false);
              onNavigate('/app');
            }}
            className="btn-neon w-full justify-center py-3 text-sm mt-2"
          >
            <span>Open Developer Workspace</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </nav>
  );
};
