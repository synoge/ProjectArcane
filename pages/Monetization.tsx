
import React from 'react';
import { LandPlot } from 'lucide-react';

const Monetization: React.FC = () => {
    return (
        <div className="p-8 h-full flex flex-col items-center justify-center text-center">
            <LandPlot size={48} className="mb-4 text-gray-500" />
            <h1 className="text-4xl font-extrabold text-white tracking-tight">Monetization</h1>
            <p className="mt-2 text-lg text-gray-400">This feature is coming soon.</p>
            <p className="max-w-xl mt-4 text-gray-500">
                In the future, this is where you'll be able to manage subscriptions and offer exclusive,
                paid access to your worlds for patrons or customers.
            </p>
        </div>
    );
};

export default Monetization;
