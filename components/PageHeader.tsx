import React from 'react';

interface PageHeaderProps {
    eyebrow?: string;
    title: string;
    description: string;
    actions?: React.ReactNode;
}

const PageHeader: React.FC<PageHeaderProps> = ({ eyebrow, title, description, actions }) => (
    <header className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-3xl">
            {eyebrow && <div className="mb-2 text-xs uppercase tracking-[0.25em] text-[var(--text-muted)]">{eyebrow}</div>}
            <h1 className="font-[var(--font-display)] text-5xl tracking-tight text-white">{title}</h1>
            <p className="mt-2 text-lg text-gray-400">{description}</p>
        </div>
        {actions && <div className="flex flex-wrap items-center gap-3">{actions}</div>}
    </header>
);

export default PageHeader;
