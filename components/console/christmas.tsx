import { christmasBanner } from "@/lib/christmas.mjs";

export default function ChristmasBanner() {
  return <div dangerouslySetInnerHTML={{ __html: christmasBanner() }} />;
}
