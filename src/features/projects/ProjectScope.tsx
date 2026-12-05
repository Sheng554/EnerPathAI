/**
 * Project-scoped route wrapper (§4.1, FR-003): restores the project from the
 * URL after refresh, shows a friendly error for invalid links, never loads
 * random demo data.
 */
import { useEffect } from 'react';
import { Outlet, useParams } from 'react-router-dom';
import { LoadingBlock } from '@/components/feedback/States';
import { useProjects } from '@/stores/projects';
import { ProjectPicker } from './ProjectPicker';
import { useProjectList } from './useProjectList';

export function ProjectScope() {
  const { id } = useParams();
  const { projects, status } = useProjectList();
  const setActive = useProjects((s) => s.setActive);
  const project = projects.find((p) => p.id === id);

  useEffect(() => {
    if (project) setActive(project.id);
  }, [project, setActive]);

  if (!project && (status === 'loading' || status === 'idle')) return <LoadingBlock rows={4} />;
  if (!project) {
    return (
      <ProjectPicker
        title={`Project “${id}” was not found`}
        description="The link may be outdated, archived, or reset with the demo. Choose an available project."
      />
    );
  }
  return <Outlet context={project} />;
}
