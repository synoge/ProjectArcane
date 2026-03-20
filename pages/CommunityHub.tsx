
import React from 'react';
import { Package } from 'lucide-react';

const CommunityHub: React.FC = () => {
    return (
        <div className="p-8 h-full flex flex-col items-center justify-center text-center">
            <Package size={48} className="mb-4 text-gray-500" />
            <h1 className="text-4xl font-extrabold text-white tracking-tight">Community Hub</h1>
            <p className="mt-2 text-lg text-gray-400">This feature is coming soon.</p>
            <p className="max-w-xl mt-4 text-gray-500">
                In the future, this is where you'll be able to discover projects shared by other creators,
                showcase your own public worlds, and find collaborators.
            </p>
        </div>
    );
};

export default CommunityHub;
