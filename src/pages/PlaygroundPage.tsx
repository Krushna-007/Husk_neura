import { Editor } from "../components/Editor";
import { ProjectTools } from "../components/ProjectTools";
import { PLAYGROUND } from "../lib/project-file";

export default function PlaygroundPage() {
  return <Editor page="playground" workspace={PLAYGROUND} tools={<ProjectTools />} />;
}
