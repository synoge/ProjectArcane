import React, { useEffect, useState } from 'react';
import { useTask } from '../hooks/useTask';
import { Task } from '../types';
import { CheckCircle, AlertTriangle, Loader2, X } from 'lucide-react';

const TaskItem: React.FC<{ task: Task, onDismiss: (id: string) => void }> = ({ task, onDismiss }) => {
  const [isDismissed, setIsDismissed] = useState(false);

  useEffect(() => {
    if (task.status === 'completed' || task.status === 'error') {
      const timer = setTimeout(() => {
        setIsDismissed(true);
        // After transition, actually remove it
        setTimeout(() => onDismiss(task.id), 500);
      }, 5000); // Hide after 5 seconds
      return () => clearTimeout(timer);
    }
  }, [task.status, task.id, onDismiss]);

  const getIcon = () => {
    switch (task.status) {
      case 'running': return <Loader2 className="animate-spin h-5 w-5 text-[#8c78fa]" />;
      case 'completed': return <CheckCircle className="h-5 w-5 text-green-400" />;
      case 'error': return <AlertTriangle className="h-5 w-5 text-red-400" />;
    }
  };

  const getBorderColor = () => {
     switch (task.status) {
      case 'running': return 'border-[#573dfa]/50';
      case 'completed': return 'border-green-500/50';
      case 'error': return 'border-red-500/50';
    }
  }

  if (isDismissed) return null;

  return (
    <div className={`flex items-start gap-3 p-3 bg-gray-800 border ${getBorderColor()} rounded-lg shadow-lg mb-2 transition-all duration-500 animate-fade-in`}>
      <div className="flex-shrink-0 mt-0.5">{getIcon()}</div>
      <div className="flex-grow">
        <p className="text-sm font-semibold text-white">{task.name}</p>
        {task.status === 'error' && <p className="text-xs text-red-300 mt-1">{task.error}</p>}
        {task.status === 'completed' && <p className="text-xs text-green-300 mt-1">Completed successfully.</p>}
      </div>
      <button onClick={() => onDismiss(task.id)} className="p-1 rounded-full hover:bg-gray-700">
        <X className="h-4 w-4 text-gray-400"/>
      </button>
    </div>
  );
};

const TaskRunner: React.FC = () => {
  const { tasks } = useTask();
  const [visibleTasks, setVisibleTasks] = useState<Task[]>([]);
  
  useEffect(() => {
      setVisibleTasks(tasks);
  }, [tasks]);

  const dismissTask = (id: string) => {
    setVisibleTasks(prev => prev.filter(t => t.id !== id));
  };
  
  if (visibleTasks.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 w-80 z-50">
      <style>{`
        @keyframes fade-in {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .animate-fade-in {
          animation: fade-in 0.3s ease-out forwards;
        }
      `}</style>
      {visibleTasks.map(task => (
        <TaskItem key={task.id} task={task} onDismiss={dismissTask} />
      ))}
    </div>
  );
};

export default TaskRunner;