import { resourceTags, type TagResource } from "@/lib/resource-presentation";
import type { LiveSnapshot } from "@/lib/sma-metrics";
export default function ResourceTags({
  resource,
  snapshot,
}: {
  resource: TagResource;
  snapshot?: Partial<LiveSnapshot> | null;
}) {
  return (
    <div className="resource-tags" aria-label="自动标签">
      {resourceTags(resource, snapshot).map((tag) => (
        <span key={tag}>{tag}</span>
      ))}
    </div>
  );
}
