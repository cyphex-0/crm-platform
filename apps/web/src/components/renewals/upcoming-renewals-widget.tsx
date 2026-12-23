"use client";

import { CalendarClock } from "lucide-react";
import Link from "next/link";
import { useUpcomingRenewalsQuery } from "../../graphql/generated";
import { Badge, Card, CardContent, CardDescription, CardHeader, CardTitle } from "../ui";

export function UpcomingRenewalsWidget({ defaultCurrency }: { defaultCurrency: string }) {
  const { data, loading } = useUpcomingRenewalsQuery({
    variables: { withinDays: 60, includeOverdue: true, limit: 8 },
    fetchPolicy: "cache-and-network",
  });

  const renewals = data?.upcomingRenewals ?? [];

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0">
        <div>
          <CardTitle className="flex items-center gap-2">
            <CalendarClock className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>Upcoming Contract Renewals</span>
          </CardTitle>
          <CardDescription>Active customers expiring within the next 60 days.</CardDescription>
        </div>
        <Link
          href="/companies"
          className="inline-flex h-8 items-center rounded-md border border-border bg-card px-3 text-xs font-medium text-foreground hover:bg-muted"
        >
          All Companies
        </Link>
      </CardHeader>
      <CardContent>
        {loading && !data ? (
          <p className="text-sm text-muted-foreground">Loading renewals…</p>
        ) : renewals.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No upcoming contract renewals in the next 60 days.
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {renewals.map((item) => {
              const badgeVariant =
                item.daysRemaining <= 7
                  ? "destructive"
                  : item.daysRemaining <= 30
                    ? "warning"
                    : "success";
              const badgeText =
                item.daysRemaining < 0
                  ? `Overdue ${Math.abs(item.daysRemaining)}d`
                  : `Due in ${item.daysRemaining}d`;

              return (
                <li
                  key={item.companyId}
                  className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm"
                >
                  <div className="min-w-0">
                    <Link
                      href={`/companies/${item.companyId}`}
                      className="truncate font-medium text-foreground hover:text-primary hover:underline"
                    >
                      {item.companyName}
                    </Link>
                    <p className="text-xs tabular-nums text-muted-foreground">
                      Ends {item.contractEndDate.slice(0, 10)}
                      {item.expectedRenewalAmount
                        ? ` · ${defaultCurrency} ${Number(item.expectedRenewalAmount).toLocaleString()}`
                        : ""}
                    </p>
                  </div>
                  <Badge variant={badgeVariant}>{badgeText}</Badge>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
