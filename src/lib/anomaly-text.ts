import { formatCents, formatRatio } from "./money";
import { MARGIN_FLOOR, SPEND_SPIKE_MULTIPLE, type Anomaly } from "./stats";

/** The words for a flag. One place, so the page and the exported report never say different things. */
export function describeAnomaly(a: Anomaly): { title: string; detail: string } {
  if (a.kind === "spend_spike")
    return { title: "Spending spike", detail: `Spending of ${formatCents(a.currentCents)} is more than ${SPEND_SPIKE_MULTIPLE} times the ${formatCents(a.averageCents)} average of the earlier months with data.` };
  return { title: "Margin below the floor", detail: `Margin is ${formatRatio(a.margin)}, under the ${formatRatio(MARGIN_FLOOR)} floor.` };
}
