import { useState, useEffect } from 'react';
import { Navbar } from './components/Navbar';
import { HomePage } from './components/HomePage';
import { Dashboard } from './components/Dashboard';
import { Footer } from './components/Footer';
import { ArrowLeft } from 'lucide-react';

function App() {
  const [currentPath, setCurrentPath] = useState<string>(() => {
    return window.location.pathname === '/app' ? '/app' : '/';
  });

  useEffect(() => {
    const onPopState = () => {
      setCurrentPath(window.location.pathname === '/app' ? '/app' : '/');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const handleNavigate = (path: string) => {
    if (path !== currentPath && (path === '/' || path === '/app')) {
      window.history.pushState({}, '', path);
      setCurrentPath(path);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <>
      {/* Background Lighting System */}
      <div className="bg-lighting-wrapper">
        <div className="bg-blue-fog"></div>
        <div className="bg-teal-reflection"></div>
        <div className="bg-noise"></div>
      </div>

      <div className="relative z-10 min-h-screen flex flex-col justify-between text-text-main font-sans">
        <div>
          <Navbar onNavigate={handleNavigate} currentPath={currentPath} />

          {currentPath === '/app' ? (
            <main>
              {/* Back to Home Header Ribbon */}
              <div className="max-w-5xl mx-auto pt-6 px-4 sm:px-6 lg:px-8">
                <button
                  onClick={() => handleNavigate('/')}
                  className="inline-flex items-center gap-2 text-xs font-mono text-text-muted hover:text-accent-teal transition-colors py-1 px-3 rounded-lg bg-white/5 border border-white/10 hover:border-accent-teal/40"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to Overview</span>
                </button>
              </div>
              <Dashboard />
            </main>
          ) : (
            <main>
              <HomePage onNavigate={handleNavigate} />
            </main>
          )}
        </div>

        <Footer />
      </div>
    </>
  );
}

export default App;
