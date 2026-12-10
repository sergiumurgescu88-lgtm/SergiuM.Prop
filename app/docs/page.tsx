import { MainLayout } from '@/components/layout/MainLayout';
import { DocumentationView } from '@/components/docs/DocumentationView';

export default function DocsPage() {
  return (
    <MainLayout routeOverride="docs">
      <DocumentationView />
    </MainLayout>
  );
}
