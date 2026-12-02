import type { Metadata } from 'next';

type ToolkitRouteProps = { params: Promise<{ slug?: string[] }> };

export async function generateMetadata({ params }: ToolkitRouteProps): Promise<Metadata> {
  const { slug } = await params;
  const { toolkitTitle } = await import('../../../toolkit/DesignKit');
  return { title: toolkitTitle(slug?.join('/') ?? '') };
}

export default async function ToolkitRoute({ params }: ToolkitRouteProps) {
  const { slug } = await params;
  const { DesignKit } = await import('../../../toolkit/DesignKit');
  return <DesignKit current={slug?.join('/') ?? ''} />;
}
