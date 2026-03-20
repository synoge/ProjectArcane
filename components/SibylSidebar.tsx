
import React, { useState } from 'react';
import { Project, Permissions } from '../types';
import { X, Plus, Trash2 } from 'lucide-react';

interface ShareModalProps {
  project: Project;
  onClose: () => void;
  onSave: (project: Project, collaborators: Record<string, Permissions>) => void;
}

const ShareModal: React.FC<ShareModalProps> = ({ project, onClose, onSave }) => {
    const [collaborators, setCollaborators] = useState(project.collaborators || {});
    const [newCollabEmail, setNewCollabEmail] = useState('');

    const handleAddCollaborator = () => {
        if (newCollabEmail && !collaborators[newCollabEmail]) {
            setCollaborators({ ...collaborators, [newCollabEmail]: Permissions.VIEW });
            setNewCollabEmail('');
        }
    };

    const handleRemoveCollaborator = (email: string) => {
        const newCollaborators = { ...collaborators };
        delete newCollaborators[email];
        setCollaborators(newCollaborators);
    };

    const handlePermissionChange = (email: string, permission: Permissions) => {
        setCollaborators({ ...collaborators, [email]: permission });
    };

    const handleSave = () => {
        onSave(project, collaborators);
        onClose();
    };

    return (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4" onClick={onClose}>
            <div className="bg-gray-800 rounded-xl border border-gray-600 w-full max-w-lg" onClick={e => e.stopPropagation()}>
                <header className="flex justify-between items-center p-4 border-b border-gray-700">
                    <h2 className="text-xl font-bold text-white">Share "{project.name}"</h2>
                    <button onClick={onClose} className="p-1 rounded-full hover:bg-gray-700"><X className="h-6 w-6 text-gray-400"/></button>
                </header>
                <div className="p-6 space-y-4">
                    <p className="text-sm text-gray-400">Invite others to collaborate on your project. In this demo, users are identified by email.</p>
                    <div className="flex gap-2">
                        <input
                            type="email"
                            value={newCollabEmail}
                            onChange={e => setNewCollabEmail(e.target.value)}
                            placeholder="user@example.com"
                            className="flex-grow bg-gray-700 border border-gray-600 rounded-lg p-2"
                        />
                        <button onClick={handleAddCollaborator} className="flex items-center bg-indigo-600 text-white font-semibold py-2 px-4 rounded-lg hover:bg-indigo-500">
                            <Plus className="h-5 w-5 mr-1" /> Add
                        </button>
                    </div>

                    <div className="space-y-2">
                        <h3 className="font-semibold text-gray-300">Collaborators</h3>
                        <div className="max-h-60 overflow-y-auto space-y-2 pr-2">
                            {/* Owner */}
                            <div className="flex items-center justify-between p-2 bg-gray-900/50 rounded-md">
                                <span className="text-gray-300">{project.ownerId} (Owner)</span>
                                <span className="text-xs font-semibold text-yellow-400">Owner</span>
                            </div>
                            {Object.entries(collaborators).map(([email, permission]) => (
                                <div key={email} className="flex items-center justify-between p-2 bg-gray-700/50 rounded-md">
                                    <span className="text-gray-300">{email}</span>
                                    <div className="flex items-center gap-2">
                                        <select
                                            value={permission}
                                            onChange={e => handlePermissionChange(email, e.target.value as Permissions)}
                                            className="bg-gray-800 border-gray-600 rounded-md p-1 text-xs"
                                        >
                                            <option value={Permissions.VIEW}>Can View</option>
                                            <option value={Permissions.EDIT}>Can Edit</option>
                                        </select>
                                        <button onClick={() => handleRemoveCollaborator(email)} className="text-gray-400 hover:text-red-400 p-1">
                                            <Trash2 size={16} />
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
                 <footer className="p-4 border-t border-gray-700 flex justify-end">
                    <button onClick={handleSave} className="bg-green-600 text-white font-semibold py-2 px-6 rounded-lg hover:bg-green-500">
                        Save Changes
                    </button>
                </footer>
            </div>
        </div>
    );
};

export default ShareModal;

