import React, { createContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { api } from '../services/aiService';
import { projectRepository } from '../services/repositories/projectRepository';
import { useTask } from '../hooks/useTask';
import { useAuth } from '../hooks/useAuth';
import type { Project, StoryBible } from '../types';

interface ProjectContextType {
  projects: Project[];
  currentProject: Project | null;
  isLoading: boolean;
  isProjectModalOpen: boolean;
  createProject: (name: string) => Promise<void>;
  createProjectFromBible: (name: string, bible: StoryBible) => Promise<void>;
  switchProject: (projectId: string) => void;
  deleteProject: (projectId: string) => Promise<void>;
  createRealm: (parentProject: Project, realmName: string, realmDescription: string) => Promise<void>;
  refreshProjects: () => Promise<Project[]>;
  setIsProjectModalOpen: (isOpen: boolean) => void;
  updateProject: (project: Project) => Promise<void>;
}

const CURRENT_PROJECT_KEY = 'chimera-current-project-id';

export const ProjectContext = createContext<ProjectContextType | undefined>(undefined);

export const ProjectProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [projects, setProjects] = useState<Project[]>([]);
  const [currentProject, setCurrentProject] = useState<Project | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isProjectModalOpen, setIsProjectModalOpen] = useState(false);
  const { runTask } = useTask();

  const refreshProjects = useCallback(async () => {
    if (!user) {
        setProjects([]);
        return [];
    }
    const loadedProjects = await projectRepository.getProjects(user.id);
    setProjects(loadedProjects);
    return loadedProjects;
  }, [user]);

  useEffect(() => {
    if (user) {
        const initialize = async () => {
            setIsLoading(true);
            const loadedProjects = await refreshProjects();
            
            const lastProjectId = localStorage.getItem(CURRENT_PROJECT_KEY);
            let projectToSet: Project | null = null;

            if (lastProjectId) {
                projectToSet = loadedProjects.find(p => p.id === lastProjectId) || null;
            }
            
            if (!projectToSet && loadedProjects.length > 0) {
                projectToSet = loadedProjects[0];
            }
            
            if (projectToSet) {
                setCurrentProject(projectToSet);
                localStorage.setItem(CURRENT_PROJECT_KEY, projectToSet.id);
            } else {
                setCurrentProject(null);
            }
            
            setIsLoading(false);
        };
        initialize();
    } else {
        // Not logged in, clear all project data
        setProjects([]);
        setCurrentProject(null);
        setIsLoading(false);
    }
  }, [user, refreshProjects]);


  const switchProject = useCallback((projectId: string) => {
    const projectToSwitch = projects.find(p => p.id === projectId);
    if (projectToSwitch) {
      setCurrentProject(projectToSwitch);
      localStorage.setItem(CURRENT_PROJECT_KEY, projectId);
    }
  }, [projects]);
  
  const createProject = async (name: string) => {
    if (!user) throw new Error("User must be logged in to create a project.");
    const newProject = await projectRepository.addProject(name, user.id);
    const updatedProjects = await refreshProjects();
    if (newProject) {
        const projectInList = updatedProjects.find(p => p.id === newProject.id);
        if (projectInList) {
            setCurrentProject(projectInList);
            localStorage.setItem(CURRENT_PROJECT_KEY, newProject.id);
        }
    }
  };

  const createProjectFromBible = async (name: string, bible: StoryBible) => {
    if (!user) throw new Error("User must be logged in to create a project.");
    const newProject = await projectRepository.addProjectFromStoryBible(name, user.id, bible);
    const updatedProjects = await refreshProjects();
    if (newProject) {
        const projectInList = updatedProjects.find(p => p.id === newProject.id);
        if (projectInList) {
            setCurrentProject(projectInList);
            localStorage.setItem(CURRENT_PROJECT_KEY, newProject.id);
        }
    }
  };

  const deleteProject = async (projectId: string) => {
    await projectRepository.deleteProject(projectId);
    const updatedProjects = await refreshProjects();
    if (currentProject?.id === projectId || projects.some(p => p.parentProjectId === projectId && p.id === currentProject?.id)) {
      if (updatedProjects.length > 0) {
        switchProject(updatedProjects[0].id);
      } else {
        setCurrentProject(null);
        localStorage.removeItem(CURRENT_PROJECT_KEY);
      }
    }
  };

  const createRealm = async (parentProject: Project, realmName: string, realmDescription: string) => {
      const taskName = `Forking Realm: ${realmName}`;
      const taskLogic = async () => {
          const originalLore = await projectRepository.getLoreForProject(parentProject.id);
          const regeneratedLore = await api.realms.regenerateLoreForRealm(originalLore, realmDescription);
          const newRealm = await projectRepository.createRealm(parentProject, realmName, realmDescription, regeneratedLore);
          return newRealm;
      };

      runTask(taskName, taskLogic, (newRealm) => {
          refreshProjects().then(updatedProjects => {
              const realmInList = updatedProjects.find(p => p.id === newRealm.id);
              if (realmInList) {
                  switchProject(realmInList.id);
              }
          });
      });
  };
  
  const updateProject = async (project: Project) => {
      await projectRepository.updateProject(project);
      await refreshProjects();
  }

  const value: ProjectContextType = {
    projects,
    currentProject,
    isLoading,
    isProjectModalOpen,
    createProject,
    createProjectFromBible,
    switchProject,
    deleteProject,
    createRealm,
    refreshProjects,
    setIsProjectModalOpen,
    updateProject,
  };

  return <ProjectContext.Provider value={value}>{children}</ProjectContext.Provider>;
};

