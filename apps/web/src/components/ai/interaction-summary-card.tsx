"use client";

import { ApolloError } from "@apollo/client";
import { AlertCircle, CheckCircle2, ListPlus, RefreshCw, Sparkles } from "lucide-react";
import { useState } from "react";
import {
  type AiSummaryEntityType,
  type SummarizeInteractionsMutation,
  useCreateTaskFromAiActionMutation,
  useSummarizeInteractionsMutation,
} from "../../graphql/generated";
import { useToast } from "../../providers/toast-provider";
import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle } from "../ui";

type SummaryData = SummarizeInteractionsMutation["summarizeInteractions"];

function mapSummaryError(error: unknown): { title: string; message: string } {
  if (error instanceof ApolloError) {
    const ext = error.graphQLErrors[0]?.extensions;
    if (ext?.httpStatus === 429 || ext?.code === "RATE_LIMITED") {
      return {
        title: "Hourly AI limit reached",
        message: error.message || "Please retry later once your rate-limit window resets.",
      };
    }
    if (ext?.httpStatus === 503 || ext?.code === "SERVICE_UNAVAILABLE") {
      return {
        title: "AI Copilot unavailable",
        message: error.message || "AI summarization is disabled or paused on this environment.",
      };
    }
  }
  return {
    title: "Could not summarize history",
    message: error instanceof Error ? error.message : "An unexpected error occurred.",
  };
}

export interface InteractionSummaryCardProps {
  entityType: AiSummaryEntityType;
  entityId: string;
  canCreateTask?: boolean;
}

export function InteractionSummaryCard({
  entityType,
  entityId,
  canCreateTask = true,
}: InteractionSummaryCardProps) {
  const { showToast } = useToast();
  const [summaryData, setSummaryData] = useState<SummaryData | null>(null);
  const [errorState, setErrorState] = useState<{ title: string; message: string } | null>(null);
  const [createdTaskTitles, setCreatedTaskTitles] = useState<Record<string, boolean>>({});
  const [convertingTitle, setConvertingTitle] = useState<string | null>(null);

  const [summarize, { loading }] = useSummarizeInteractionsMutation();
  const [createTask] = useCreateTaskFromAiActionMutation();

  const runSummary = async (forceRefresh: boolean) => {
    setErrorState(null);
    try {
      const res = await summarize({
        variables: { entityType, entityId, forceRefresh },
      });
      if (res.data?.summarizeInteractions) {
        setSummaryData(res.data.summarizeInteractions);
      }
    } catch (error) {
      setErrorState(mapSummaryError(error));
    }
  };

  const handleConvertToTask = async (
    action: SummaryData["summary"]["recommendedNextActions"][number],
  ) => {
    setConvertingTitle(action.title);
    try {
      await createTask({
        variables: {
          input: {
            entityType,
            entityId,
            title: action.title,
            description: action.description,
            type: action.taskType,
            priority: action.priority,
            suggestedDueInDays: action.suggestedDueInDays,
          },
        },
      });
      setCreatedTaskTitles((prev) => ({ ...prev, [action.title]: true }));
      showToast({
        title: "Follow-up task created",
        description: `"${action.title}" added to your task queue.`,
        variant: "success",
      });
    } catch (error) {
      showToast({
        title: "Could not create task",
        description: error instanceof Error ? error.message : undefined,
        variant: "error",
      });
    } finally {
      setConvertingTitle(null);
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <Sparkles className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>AI Interaction Summary</span>
            </CardTitle>
            {summaryData ? (
              <Badge variant={summaryData.cacheHit ? "neutral" : "primary"}>
                {summaryData.cacheHit ? "Cached" : "Fresh"}
              </Badge>
            ) : null}
          </div>
          <CardDescription>
            Executive digest of logged calls, emails, notes, and recommended next steps.
          </CardDescription>
        </div>

        <div className="flex items-center gap-2">
          {summaryData ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={loading}
              onClick={() => void runSummary(true)}
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              <span>Refresh</span>
            </Button>
          ) : (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={loading}
              onClick={() => void runSummary(false)}
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{loading ? "Summarizing..." : "Summarize History"}</span>
            </Button>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {errorState ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-semibold">{errorState.title}</p>
              <p className="mt-0.5">{errorState.message}</p>
            </div>
          </div>
        ) : null}

        {!summaryData && !errorState ? (
          <p className="text-xs text-muted-foreground">
            Click <strong>Summarize History</strong> to synthesize recent communications into
            status, objections, and actionable follow-ups. Cached automatically until new activity
            is logged.
          </p>
        ) : null}

        {summaryData ? (
          <div className="space-y-4">
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Current Status
              </p>
              <p className="text-sm text-foreground">{summaryData.summary.currentStatus}</p>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Key Needs &amp; Objections
              </p>
              <ul className="list-disc space-y-1 pl-5 text-sm text-foreground">
                {summaryData.summary.keyNeedsAndObjections.map((item, idx) => (
                  <li key={`${idx}-${item.slice(0, 16)}`}>{item}</li>
                ))}
              </ul>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Recommended Next Actions
              </p>
              <div className="space-y-2">
                {summaryData.summary.recommendedNextActions.map((action) => {
                  const created = Boolean(createdTaskTitles[action.title]);
                  const isBusy = convertingTitle === action.title;
                  return (
                    <div
                      key={action.title}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-muted/20 p-3"
                    >
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-medium text-foreground">{action.title}</p>
                          <Badge variant="neutral">{action.taskType.replaceAll("_", " ")}</Badge>
                          <Badge
                            variant={
                              action.priority === "URGENT" || action.priority === "HIGH"
                                ? "warning"
                                : "neutral"
                            }
                          >
                            {action.priority}
                          </Badge>
                        </div>
                        {action.description ? (
                          <p className="text-xs text-muted-foreground">{action.description}</p>
                        ) : null}
                      </div>

                      {canCreateTask ? (
                        <Button
                          type="button"
                          variant={created ? "ghost" : "secondary"}
                          size="sm"
                          disabled={created || isBusy}
                          onClick={() => void handleConvertToTask(action)}
                        >
                          {created ? (
                            <>
                              <CheckCircle2
                                className="h-3.5 w-3.5 text-success"
                                aria-hidden="true"
                              />
                              <span>Task Created</span>
                            </>
                          ) : (
                            <>
                              <ListPlus className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{isBusy ? "Creating..." : "Convert to Task"}</span>
                            </>
                          )}
                        </Button>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </div>

            <p className="text-[11px] text-muted-foreground">
              Model: {summaryData.modelUsed} · Updated{" "}
              {new Date(summaryData.generatedAt).toLocaleString()}
            </p>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
