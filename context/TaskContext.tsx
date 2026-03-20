import React, { createContext, useState, useCallback, ReactNode } from 'react';
import { Task, TaskStatus } from '../types';

interface TaskContextType {
  tasks: Task[];
  runTask: <T>(name: string, promiseFn: () => Promise<T>, onComplete?: (result: T) => void, onError?: (error: Error) => void) => void;
  clearCompleted: () => void;
}

export const TaskContext = createContext<TaskContextType | undefined>(undefined);

export const TaskProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [tasks, setTasks] = useState<Task[]>([]);

  const runTask = useCallback(<T,>(
    name: string, 
    promiseFn: () => Promise<T>, 
    onComplete?: (result: T) => void, 
    onError?: (error: Error) => void
  ) => {
    const taskId = `task-${Date.now()}-${Math.random()}`;
    const newTask: Task = {
      id: taskId,
      name,
      status: 'running',
      createdAt: new Date(),
    };

    setTasks(prev => [newTask, ...prev]);

    promiseFn()
      .then(result => {
        setTasks(prev => prev.map(t => t.id === taskId ? { ...t, status: 'completed' as TaskStatus, completedAt: new Date() } : t));
        if (onComplete) {
          onComplete(result);
        }
      })
      .catch(err => {
        const errorMessage = err instanceof Error ? err.message : 'An unknown error occurred.';
        setTasks(prev => prev.map(t => t.id === taskId ? { ...t, status: 'error' as TaskStatus, error: errorMessage, completedAt: new Date() } : t));
        if (onError) {
            onError(err);
        }
      });
  }, []);
  
  const clearCompleted = useCallback(() => {
    setTasks(prev => prev.filter(t => t.status === 'running'));
  }, []);

  const value = { tasks, runTask, clearCompleted };

  return <TaskContext.Provider value={value}>{children}</TaskContext.Provider>;
};
