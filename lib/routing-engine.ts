import type { RuleConditions, RoutingRule, Priority } from "./types";

export interface RoutingInput {
  buildingId: string;
  category: string;
  priority: Priority;
  title: string;
  description: string;
}

export function parseConditions(rule: Pick<RoutingRule, "conditions">): RuleConditions {
  try {
    return JSON.parse(rule.conditions) as RuleConditions;
  } catch {
    return {};
  }
}

export function ruleMatches(rule: RoutingRule, input: RoutingInput): boolean {
  if (!rule.active) return false;
  const c = parseConditions(rule);
  if (c.buildingId && c.buildingId !== input.buildingId) return false;
  if (c.category && c.category !== "ANY" && c.category !== input.category) return false;
  if (c.priority && c.priority !== input.priority) return false;
  if (c.keyword) {
    const haystack = `${input.title} ${input.description}`.toLowerCase();
    if (!haystack.includes(c.keyword.toLowerCase())) return false;
  }
  return true;
}

export function findRoute(rules: RoutingRule[], input: RoutingInput): RoutingRule | null {
  const ordered = [...rules]
    .filter((r) => r.active)
    .sort((a, b) => a.sort_order - b.sort_order);
  return ordered.find((rule) => ruleMatches(rule, input)) ?? null;
}

export function describeConditions(conditions: RuleConditions, buildingName?: string, categoryLabel?: string): string[] {
  const parts: string[] = [];
  if (conditions.buildingId) parts.push(buildingName ?? "Selected building");
  if (conditions.category) parts.push(categoryLabel ?? conditions.category);
  if (conditions.priority) parts.push(`${conditions.priority.charAt(0)}${conditions.priority.slice(1).toLowerCase()} priority`);
  if (conditions.keyword) parts.push(`contains “${conditions.keyword}”`);
  return parts.length ? parts : ["Any request"];
}
