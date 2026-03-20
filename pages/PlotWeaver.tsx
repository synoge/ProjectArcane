
import React, { useState, useEffect } from 'react';
import { useProject } from '../hooks/useProject';
import { dbService } from '../services/dbService';
import { Plot, Fragment } from '../types';
import { PlotWeaver as PlotWeaverComponent } from '../components/PlotWeaver';

const PlotWeaver: React.FC = () => {
    const { currentProject } = useProject();
    const [plots, setPlots] = useState<Plot[]>([]);

    useEffect(() => {
        if (currentProject) {
            dbService.getPlotsForProject(currentProject.id).then(setPlots);
        }
    }, [currentProject]);

    const handleSave = async () => {
        // In this view, save might imply saving modified plots back to DB
        // Since the component might update local state, we iterate and save
        if (currentProject) {
            // This is a simplified save. Ideally, track specific changes.
            // For now, we don't have deep editing in the tree view that requires manual save 
            // other than what the component handles internally or via prompts.
            // If we add drag-and-drop reordering to PlotWeaver, we'd need this.
        }
    };

    const handleSendToFragments = async (title: string, content: string) => {
        if (!currentProject || !content.trim()) return;
        
        const newNote: Fragment = {
            id: `fragment-${Date.now()}`,
            projectId: currentProject.id,
            x: 100, y: 100,
            width: 250, height: 200,
            title: title || 'Plot Fragment',
            content: content,
            type: 'note',
            color: '#ff00ff',
            backgroundColor: '#111827',
            textColor: '#d1d5db',
            zIndex: 10,
            opacity: 1,
            isCollapsed: false,
            createdAt: new Date(),
            updatedAt: new Date(),
        };
        
        await dbService.saveFragment(newNote);
        alert("Saved to Fragments!");
    };

    const handleImportFromFragments = (callback: (content: string) => void) => {
        // Not implemented for standalone viewer yet, simpler to keep it read-only/visualization focused
        alert("Import feature is available in The Scribe.");
    };

    return (
        <div className="h-full">
            <PlotWeaverComponent 
                plots={plots}
                setPlots={setPlots}
                onSave={handleSave}
                onSendToFragments={handleSendToFragments}
                onImportFromFragments={handleImportFromFragments}
            />
        </div>
    );
};

export default PlotWeaver;
