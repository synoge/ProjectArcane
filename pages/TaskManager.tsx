
import React from 'react';
import { Link } from 'react-router-dom';

// This component is deprecated. Redirecting to Fragments.
const TaskManager: React.FC = () => {
    return (
        <div className="p-8 h-full flex flex-col items-center justify-center">
            <h1 className="text-2xl font-bold text-white">The Task Manager has been upgraded to Fragments Notes.</h1>
            <Link to="/fragments" className="text-indigo-400 hover:underline mt-4">Go to Fragments</Link>
        </div>
    );
};

export default TaskManager;
