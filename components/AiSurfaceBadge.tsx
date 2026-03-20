import React, { useMemo } from 'react';
import { Cpu, Sparkles } from 'lucide-react';
import { useConfig } from '../context/ConfigContext';
import { getImageProviderBadge, getProviderBadge } from '../services/brand';

interface AiSurfaceBadgeProps {
    label?: string;
    compact?: boolean;
    mode?: 'text' | 'image';
}

const AiSurfaceBadge: React.FC<AiSurfaceBadgeProps> = ({ label = 'AI Route', compact = false, mode = 'text' }) => {
    const { config } = useConfig();
    const badge = useMemo(() => {
        if (mode === 'image') {
            const image = getImageProviderBadge(config);
            return {
                tone: image.ready ? 'local' as const : 'cloud' as const,
                detail: image.detail,
            };
        }
        return getProviderBadge(config);
    }, [config, mode]);

    return (
        <div
            className={[
                'inline-flex items-center gap-2 rounded-full border px-3 py-1.5',
                badge.tone === 'local'
                    ? 'border-[var(--color-accent-secondary)]/30 bg-[var(--color-accent-secondary)]/10 text-[var(--text-main)]'
                    : 'border-[var(--border-color)] bg-[var(--bg-panel)] text-[var(--text-main)]',
            ].join(' ')}
        >
            {badge.tone === 'local' ? <Cpu className="h-3.5 w-3.5" /> : <Sparkles className="h-3.5 w-3.5" />}
            <div className="leading-none">
                {!compact && <div className="text-[10px] uppercase tracking-[0.2em] opacity-80">{label}</div>}
                <div className="text-xs font-semibold">{badge.detail}</div>
            </div>
        </div>
    );
};

export default AiSurfaceBadge;
