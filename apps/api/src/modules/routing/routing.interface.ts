import type { RoutingStrategy } from "@bizpilot/database";

export type LeadAssignmentMode =
  "MANUAL" | "ROUND_ROBIN" | "WORKLOAD_BALANCE" | "REASSIGN_ON_DEACTIVATE" | "IMPORT";

export interface RoutingMatchConditions {
  sources?: string[];
}

export interface RoutingRuleDto {
  id: string;
  organizationId: string;
  name: string;
  isActive: boolean;
  priority: number;
  strategy: RoutingStrategy;
  matchConditionsJson: RoutingMatchConditions | null;
  eligibleUserIdsJson: string[];
  lastAssignedIndex: number;
  lastAssignedUserId: string | null;
  respectMaxActiveLeads: boolean;
  fallbackManagerId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface UpsertRoutingRuleInput {
  id?: string;
  name: string;
  isActive?: boolean;
  priority?: number;
  strategy: RoutingStrategy;
  matchConditionsJson?: RoutingMatchConditions | null;
  eligibleUserIdsJson: string[];
  respectMaxActiveLeads?: boolean;
  fallbackManagerId?: string | null;
}

export interface AssignLeadResult {
  assignedUserId: string | null;
  assignmentMode: LeadAssignmentMode;
  ruleId: string | null;
  fallbackUsed: boolean;
}
