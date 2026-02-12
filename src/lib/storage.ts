export interface ProjectDoc {
    name: string;
    url: string;
    uploadedAt: string;
}

export interface Project {
    id: string;
    name: string;
    createdAt: string;
    docs: ProjectDoc[];
}

const STORAGE_KEY = 'aggroso-rag-projects';

/**
 * Generates a random Pinecone-compatible index name.
 * Must be lowercase, alphanumeric + hyphens, max 45 chars.
 */
export const generateProjectId = (): string => {
    const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
    const randomPart = Array.from({ length: 8 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
    return `proj-${randomPart}`;
};

export const getProjects = (): Project[] => {
    if (typeof window === 'undefined') return [];
    const data = localStorage.getItem(STORAGE_KEY);
    return data ? JSON.parse(data) : [];
};

export const addProject = (name: string): Project => {
    const projects = getProjects();
    const newProject: Project = {
        id: generateProjectId(),
        name,
        createdAt: new Date().toISOString(),
        docs: [],
    };
    projects.push(newProject);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(projects));
    return newProject;
};

export const getProjectById = (id: string): Project | undefined => {
    return getProjects().find(p => p.id === id);
};

export const addDocToProject = (projectId: string, doc: ProjectDoc): void => {
    const projects = getProjects();
    const project = projects.find(p => p.id === projectId);
    if (project) {
        project.docs.push(doc);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(projects));
    }
};

export const deleteProject = (projectId: string): void => {
    const projects = getProjects().filter(p => p.id !== projectId);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(projects));
};
