/** Counted from the templates themselves, so a label never promises a wrong size. */
import { formatCount } from "../model-metrics";
import { analyseNetwork } from "../network-status";
import { templates, type NetworkTemplate } from "./index";

const sizes = new Map(
  templates.map(({ id, network: { nodes, edges } }) => {
    const total = analyseNetwork(nodes, edges).metrics?.totalParams ?? 0;
    return [id, `${nodes.length} layers, ${formatCount(total)} parameters`];
  })
);

export const templateSize = ({ id }: NetworkTemplate) => sizes.get(id) ?? "";
