import React, { ReactNode, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Compass } from 'lucide-react';
import AiSurfaceBadge from './AiSurfaceBadge';

interface GeneratorPageProps {
    title: string;
    description: string;
    children: ReactNode;
    aiMode?: 'text' | 'image' | 'hybrid' | 'none';
    availabilityLabel?: string;
}

const GeneratorPage: React.FC<GeneratorPageProps> = ({ title, description, children, aiMode = 'none', availabilityLabel }) => {
    const navigate = useNavigate();
    const lastWorkspace = localStorage.getItem('archivane-last-route') || '/dashboard';

    useEffect(() => {
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                const target = event.target as HTMLElement | null;
                if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) {
                    return;
                }
                navigate('/oracle/generators');
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [navigate]);

    return (
        <div className="h-full flex flex-col bg-[var(--bg-app)]">
            <header className="sticky top-0 z-10 border-b border-[var(--border-color)] bg-[var(--bg-app)]/92 p-8 pb-4 backdrop-blur flex-shrink-0">
                <div className="mb-4 flex flex-wrap items-center gap-3">
                    <Link to="/oracle/generators" className="flex items-center text-sm text-[var(--color-accent)] hover:text-white">
                        <ArrowLeft size={16} className="mr-2" />
                        Back to Observatory
                    </Link>
                    <button type="button" onClick={() => navigate(lastWorkspace)} className="flex items-center text-sm text-[var(--text-muted)] hover:text-white">
                        <Compass size={16} className="mr-2" />
                        Back to Workspace
                    </button>
                    <div className="rounded-full border border-[var(--border-color)] px-3 py-1 text-[10px] uppercase tracking-[0.22em] text-[var(--text-muted)]">
                        Esc returns to Observatory
                    </div>
                    {availabilityLabel && (
                        <div className="rounded-full border border-[var(--color-accent)]/25 bg-[var(--color-accent)]/10 px-3 py-1 text-[10px] uppercase tracking-[0.22em] text-[var(--text-main)]">
                            {availabilityLabel}
                        </div>
                    )}
                    {(aiMode === 'text' || aiMode === 'hybrid') && <AiSurfaceBadge label="Text Model" compact />}
                    {(aiMode === 'image' || aiMode === 'hybrid') && <AiSurfaceBadge label="Image Model" compact mode="image" />}
                </div>
                <h1 className="font-[var(--font-display)] text-5xl font-extrabold text-white tracking-tight">{title}</h1>
                <p className="mt-2 text-lg text-gray-400">{description}</p>
            </header>
            
            <div className="flex-grow overflow-hidden px-2">
                {children}
            </div>
        </div>
    );
};

export default GeneratorPage;
