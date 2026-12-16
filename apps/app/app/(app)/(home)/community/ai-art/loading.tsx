import { GallerySkeleton } from "@/components/community/community-skeletons";

// The AI art tab while it loads, under the shared header (../layout.tsx).
export default function Loading() {
  return <GallerySkeleton view="ai-art" />;
}
