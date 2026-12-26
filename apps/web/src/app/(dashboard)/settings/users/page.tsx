"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { emailSchema } from "@bizpilot/shared";
import { AlertTriangle, Check, Copy, MailCheck, RotateCw, UserPlus, X } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ConfirmDialog,
  EmptyState,
  ErrorFallback,
  Input,
  ModalDialog,
  SelectField,
  SkeletonTable,
} from "../../../../components/ui";
import {
  UserRole,
  UserStatus,
  useDeactivateUserMutation,
  useInviteUserMutation,
  useOrganizationUsersQuery,
  usePendingInvitationsQuery,
  useResendInvitationMutation,
  useRevokeInvitationMutation,
  useUpdateUserRoleMutation,
} from "../../../../graphql/generated";
import { Permission, hasPermission } from "../../../../lib/permissions";
import { useAuth } from "../../../../providers/auth-provider";
import { useToast } from "../../../../providers/toast-provider";

const inviteSchema = z.object({
  email: emailSchema,
  role: z.nativeEnum(UserRole),
});

type InviteFormValues = z.infer<typeof inviteSchema>;

export default function UsersSettingsPage() {
  const { user: currentUser } = useAuth();
  const { showToast } = useToast();
  const canManageUsers = currentUser
    ? hasPermission(currentUser.role, Permission.USERS_MANAGE)
    : false;

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [roleFilter, setRoleFilter] = useState<string>("");
  const [page, setPage] = useState(1);

  const [inviteOpen, setInviteOpen] = useState(false);
  const [revokeTargetId, setRevokeTargetId] = useState<string | null>(null);
  const [resendingInviteId, setResendingInviteId] = useState<string | null>(null);
  const [lastInviteBanner, setLastInviteBanner] = useState<{
    invitationId: string;
    email: string;
    emailSent: boolean;
    emailError: string | null;
    inviteUrl: string | null;
  } | null>(null);
  const [copiedInviteLink, setCopiedInviteLink] = useState(false);
  const [deactivateTarget, setDeactivateTarget] = useState<{
    id: string;
    fullName: string;
    email: string;
  } | null>(null);
  const [reassignToUserId, setReassignToUserId] = useState("");

  const { data, loading, error, refetch } = useOrganizationUsersQuery({
    variables: {
      filter: {
        search: search.trim() || undefined,
        status: (statusFilter || undefined) as UserStatus | undefined,
        role: (roleFilter || undefined) as UserRole | undefined,
      },
      pagination: { page, pageSize: 20 },
    },
  });

  const { data: invitesData, refetch: refetchInvites } = usePendingInvitationsQuery({
    skip: !canManageUsers,
  });

  const [inviteUser, { loading: inviting }] = useInviteUserMutation();
  const [resendInvitation] = useResendInvitationMutation();
  const [revokeInvitation, { loading: revoking }] = useRevokeInvitationMutation();
  const [updateUserRole] = useUpdateUserRoleMutation();
  const [deactivateUser, { loading: deactivating }] = useDeactivateUserMutation();

  const inviteForm = useForm<InviteFormValues>({
    resolver: zodResolver(inviteSchema),
    defaultValues: { email: "", role: UserRole.Rep },
  });

  const handleCopyInviteLink = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedInviteLink(true);
      showToast({
        title: "Invite link copied",
        description: "Share this one-time link directly with your teammate.",
        variant: "success",
      });
    } catch {
      showToast({
        title: "Unable to copy automatically",
        description: "Select and copy the invite link manually from the banner.",
        variant: "error",
      });
    }
  };

  const handleInviteSubmit = async (values: InviteFormValues) => {
    try {
      const res = await inviteUser({ variables: { input: values } });
      await refetchInvites();
      inviteForm.reset({ email: "", role: UserRole.Rep });
      setInviteOpen(false);
      const created = res.data?.inviteUser;
      const emailSent = created?.emailSent !== false;
      setCopiedInviteLink(false);
      if (created) {
        setLastInviteBanner({
          invitationId: created.id,
          email: created.email,
          emailSent,
          emailError: created.emailError ?? null,
          inviteUrl: created.inviteUrl ?? null,
        });
      }
      if (emailSent) {
        showToast({
          title: "Invitation sent",
          description: `Sent workspace invite to ${values.email}`,
          variant: "success",
        });
      } else {
        showToast({
          title: "Invitation saved, email not delivered",
          description: created?.emailError ?? "Copy the invite link to share it manually.",
          variant: "error",
        });
      }
    } catch (err) {
      await refetchInvites();
      showToast({
        title: "Unable to send invitation",
        description: err instanceof Error ? err.message : undefined,
        variant: "error",
      });
    }
  };

  const handleResendInvitation = async (invitationId: string) => {
    setResendingInviteId(invitationId);
    try {
      const res = await resendInvitation({ variables: { invitationId } });
      await refetchInvites();
      const resent = res.data?.resendInvitation;
      const emailSent = resent?.emailSent !== false;
      setCopiedInviteLink(false);
      if (resent) {
        setLastInviteBanner({
          invitationId: resent.id,
          email: resent.email,
          emailSent,
          emailError: resent.emailError ?? null,
          inviteUrl: resent.inviteUrl ?? null,
        });
      }
      if (emailSent) {
        showToast({
          title: "Invitation resent",
          description: resent ? `Sent a fresh invite link to ${resent.email}` : undefined,
          variant: "success",
        });
      } else {
        showToast({
          title: "New invite link created, email not delivered",
          description: resent?.emailError ?? "Copy the invite link to share it manually.",
          variant: "error",
        });
      }
    } catch (err) {
      showToast({
        title: "Unable to resend invitation",
        description: err instanceof Error ? err.message : undefined,
        variant: "error",
      });
    } finally {
      setResendingInviteId(null);
    }
  };

  const handleRoleChange = async (userId: string, role: UserRole) => {
    try {
      await updateUserRole({
        variables: { userId, role },
        refetchQueries: ["OrganizationUsers"],
      });
      showToast({ title: "User role updated", variant: "success" });
    } catch (err) {
      showToast({
        title: "Role update blocked",
        description: err instanceof Error ? err.message : undefined,
        variant: "error",
      });
    }
  };

  const handleDeactivateConfirm = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!deactivateTarget) {
      return;
    }
    try {
      await deactivateUser({
        variables: {
          userId: deactivateTarget.id,
          reassignToUserId: reassignToUserId || undefined,
        },
        refetchQueries: ["OrganizationUsers"],
      });
      setDeactivateTarget(null);
      setReassignToUserId("");
      showToast({ title: "User deactivated", variant: "success" });
    } catch (err) {
      showToast({
        title: "Unable to deactivate user",
        description: err instanceof Error ? err.message : undefined,
        variant: "error",
      });
    }
  };

  const handleRevokeConfirm = async () => {
    if (!revokeTargetId) {
      return;
    }
    try {
      await revokeInvitation({ variables: { invitationId: revokeTargetId } });
      if (lastInviteBanner?.invitationId === revokeTargetId) {
        setLastInviteBanner(null);
      }
      await refetchInvites();
      setRevokeTargetId(null);
      showToast({ title: "Invitation revoked", variant: "success" });
    } catch (err) {
      showToast({
        title: "Unable to revoke invitation",
        description: err instanceof Error ? err.message : undefined,
        variant: "error",
      });
    }
  };

  const usersPage = data?.organizationUsers;
  const users = usersPage?.items ?? [];
  const activeReassignCandidates = users.filter(
    (u) => u.status === UserStatus.Active && u.id !== deactivateTarget?.id,
  );

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Team & User Management
          </h1>
          <p className="text-sm text-muted-foreground">
            Manage workspace members, role assignments, pending invitations, and offboarding.
          </p>
        </div>
        {canManageUsers ? (
          <Button onClick={() => setInviteOpen(true)}>
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            <span>Invite user</span>
          </Button>
        ) : null}
      </header>

      {lastInviteBanner ? (
        <div
          role={lastInviteBanner.emailSent ? "status" : "alert"}
          className={
            lastInviteBanner.emailSent
              ? "rounded-lg border border-success/40 bg-success/5 p-4 text-sm text-foreground"
              : "rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-sm text-foreground"
          }
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              {lastInviteBanner.emailSent ? (
                <MailCheck className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden="true" />
              ) : (
                <AlertTriangle
                  className="mt-0.5 h-4 w-4 shrink-0 text-destructive"
                  aria-hidden="true"
                />
              )}
              <div className="space-y-2">
                <div>
                  <p className="font-medium">
                    {lastInviteBanner.emailSent
                      ? `Invitation email dispatched to ${lastInviteBanner.email}`
                      : `Invitation created for ${lastInviteBanner.email}, but email delivery failed`}
                  </p>
                  {lastInviteBanner.emailSent ? (
                    <p className="text-xs text-muted-foreground">
                      If the email is delayed or filtered, you can copy this one-time invite link
                      now before closing this banner.
                    </p>
                  ) : (
                    <p className="text-xs text-destructive">
                      {lastInviteBanner.emailError ?? "The email provider rejected the request."}{" "}
                      Copy the one-time invite link below to share manually, or try Resend once
                      email configuration is fixed.
                    </p>
                  )}
                </div>

                {lastInviteBanner.inviteUrl ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <Input
                      readOnly
                      aria-label="One-time invitation link"
                      value={lastInviteBanner.inviteUrl}
                      onFocus={(e) => e.currentTarget.select()}
                      className="h-8 w-full max-w-md font-mono text-xs"
                    />
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => void handleCopyInviteLink(lastInviteBanner.inviteUrl!)}
                    >
                      {copiedInviteLink ? (
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>{copiedInviteLink ? "Copied" : "Copy invite link"}</span>
                    </Button>
                  </div>
                ) : null}
              </div>
            </div>
            <button
              type="button"
              aria-label="Dismiss invitation banner"
              onClick={() => setLastInviteBanner(null)}
              className="rounded p-1 text-muted-foreground hover:bg-muted focus:outline-none focus:ring-2 focus:ring-primary"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Workspace Members</CardTitle>
          <CardDescription>
            Historical user records remain immutable for unbroken audit attribution.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-4">
            <Input
              aria-label="Search team members"
              placeholder="Search name or email…"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="sm:col-span-2"
            />
            <SelectField
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All statuses</option>
              <option value={UserStatus.Active}>Active</option>
              <option value={UserStatus.Invited}>Invited</option>
              <option value={UserStatus.Deactivated}>Deactivated</option>
            </SelectField>
            <SelectField
              aria-label="Filter by role"
              value={roleFilter}
              onChange={(e) => {
                setRoleFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All roles</option>
              <option value={UserRole.Admin}>Admin</option>
              <option value={UserRole.Manager}>Manager</option>
              <option value={UserRole.Rep}>Rep</option>
            </SelectField>
          </div>

          {loading && !data ? (
            <SkeletonTable rows={5} columns={5} />
          ) : error ? (
            <ErrorFallback
              title="Unable to load users"
              message={error.message}
              onRetry={() => void refetch()}
            />
          ) : users.length === 0 ? (
            <EmptyState
              title="No matching team members"
              description="Try clearing your search or status/role filters."
            />
          ) : (
            <div className="overflow-x-auto rounded-md border border-border">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border bg-muted/50 text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Member</th>
                    <th className="px-4 py-2.5 font-medium">Role</th>
                    <th className="px-4 py-2.5 font-medium">Status</th>
                    <th className="px-4 py-2.5 font-medium">Last login</th>
                    {canManageUsers ? (
                      <th className="px-4 py-2.5 text-right font-medium">Actions</th>
                    ) : null}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {users.map((member) => (
                    <tr key={member.id}>
                      <td className="px-4 py-3">
                        <div className="font-medium text-foreground">{member.fullName}</div>
                        <div className="text-xs text-muted-foreground">{member.email}</div>
                      </td>
                      <td className="px-4 py-3">
                        {canManageUsers && member.status !== UserStatus.Deactivated ? (
                          <SelectField
                            aria-label={`Role for ${member.fullName}`}
                            value={member.role}
                            onChange={(e) =>
                              void handleRoleChange(member.id, e.target.value as UserRole)
                            }
                            className="w-32"
                          >
                            <option value={UserRole.Admin}>ADMIN</option>
                            <option value={UserRole.Manager}>MANAGER</option>
                            <option value={UserRole.Rep}>REP</option>
                          </SelectField>
                        ) : (
                          <Badge variant="neutral">{member.role}</Badge>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          variant={
                            member.status === UserStatus.Active
                              ? "success"
                              : member.status === UserStatus.Deactivated
                                ? "destructive"
                                : "warning"
                          }
                        >
                          {member.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 tabular-nums text-muted-foreground">
                        {member.lastLoginAt
                          ? new Intl.DateTimeFormat(undefined, {
                              dateStyle: "medium",
                              timeStyle: "short",
                            }).format(new Date(member.lastLoginAt))
                          : "Never"}
                      </td>
                      {canManageUsers ? (
                        <td className="px-4 py-3 text-right">
                          {member.status === UserStatus.Active ? (
                            <Button
                              variant="destructive"
                              size="sm"
                              onClick={() => {
                                setDeactivateTarget({
                                  id: member.id,
                                  fullName: member.fullName,
                                  email: member.email,
                                });
                                setReassignToUserId("");
                              }}
                            >
                              Deactivate
                            </Button>
                          ) : null}
                        </td>
                      ) : null}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {usersPage && usersPage.totalPages > 1 ? (
            <div className="flex items-center justify-between text-sm text-muted-foreground">
              <span className="tabular-nums">
                Page {usersPage.page} of {usersPage.totalPages} ({usersPage.totalCount} total)
              </span>
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page >= usersPage.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>

      {canManageUsers ? (
        <Card>
          <CardHeader>
            <CardTitle>Pending Invitations</CardTitle>
            <CardDescription>
              Active workspace invitations awaiting acceptance. Resending rotates the invite link
              immediately; revoking invalidates its token.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {(invitesData?.pendingInvitations.length ?? 0) === 0 ? (
              <EmptyState
                title="No pending invitations"
                description="Invite a teammate using the Invite user button above."
              />
            ) : (
              <div className="overflow-x-auto rounded-md border border-border">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-border bg-muted/50 text-xs uppercase text-muted-foreground">
                    <tr>
                      <th className="px-4 py-2.5 font-medium">Email</th>
                      <th className="px-4 py-2.5 font-medium">Role</th>
                      <th className="px-4 py-2.5 font-medium">Invited by</th>
                      <th className="px-4 py-2.5 font-medium">Expires</th>
                      <th className="px-4 py-2.5 text-right font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {invitesData?.pendingInvitations.map((invite) => (
                      <tr key={invite.id}>
                        <td className="px-4 py-3 font-medium">{invite.email}</td>
                        <td className="px-4 py-3">
                          <Badge variant="primary">{invite.role}</Badge>
                        </td>
                        <td className="px-4 py-3 text-muted-foreground">
                          {invite.invitedBy?.fullName ?? invite.invitedById}
                        </td>
                        <td className="px-4 py-3 tabular-nums text-muted-foreground">
                          {new Intl.DateTimeFormat(undefined, {
                            dateStyle: "medium",
                            timeStyle: "short",
                          }).format(new Date(invite.expiresAt))}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex justify-end gap-2">
                            <Button
                              variant="secondary"
                              size="sm"
                              disabled={resendingInviteId === invite.id}
                              onClick={() => void handleResendInvitation(invite.id)}
                            >
                              <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>
                                {resendingInviteId === invite.id ? "Resending…" : "Resend"}
                              </span>
                            </Button>
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => setRevokeTargetId(invite.id)}
                            >
                              Revoke
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      ) : null}

      {/* Invite User Modal */}
      <ModalDialog
        open={inviteOpen}
        onOpenChange={setInviteOpen}
        title="Invite teammate"
        description="Send an expiring onboarding email link to join this workspace."
      >
        <form
          onSubmit={(e) => void inviteForm.handleSubmit(handleInviteSubmit)(e)}
          className="space-y-4"
        >
          <div className="space-y-1.5">
            <label htmlFor="invite-email" className="block text-sm font-medium">
              Work email
            </label>
            <Input
              id="invite-email"
              type="email"
              spellCheck={false}
              placeholder="rep@company.com…"
              hasError={Boolean(inviteForm.formState.errors.email)}
              {...inviteForm.register("email")}
            />
            {inviteForm.formState.errors.email ? (
              <p className="text-xs text-destructive">
                {inviteForm.formState.errors.email.message}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="invite-role" className="block text-sm font-medium">
              Role
            </label>
            <SelectField id="invite-role" {...inviteForm.register("role")}>
              <option value={UserRole.Rep}>REP — Sales Representative</option>
              <option value={UserRole.Manager}>MANAGER — Sales Manager</option>
              <option value={UserRole.Admin}>ADMIN — Workspace Owner</option>
            </SelectField>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" onClick={() => setInviteOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={inviting}>
              {inviting ? "Sending invite…" : "Send invitation"}
            </Button>
          </div>
        </form>
      </ModalDialog>

      {/* Deactivate User Modal */}
      <ModalDialog
        open={Boolean(deactivateTarget)}
        onOpenChange={(open) => {
          if (!open) {
            setDeactivateTarget(null);
          }
        }}
        title={`Deactivate ${deactivateTarget?.fullName ?? "user"}`}
        description="Revokes all active sessions, disconnects realtime sockets, and disables lead routing."
      >
        <form onSubmit={(e) => void handleDeactivateConfirm(e)} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="reassign-select" className="block text-sm font-medium">
              Reassign active portfolio to (optional)
            </label>
            <SelectField
              id="reassign-select"
              value={reassignToUserId}
              onChange={(e) => setReassignToUserId(e.target.value)}
            >
              <option value="">No reassignment</option>
              {activeReassignCandidates.map((candidate) => (
                <option key={candidate.id} value={candidate.id}>
                  {candidate.fullName} ({candidate.role})
                </option>
              ))}
            </SelectField>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" onClick={() => setDeactivateTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="destructive" disabled={deactivating}>
              {deactivating ? "Deactivating…" : "Deactivate user"}
            </Button>
          </div>
        </form>
      </ModalDialog>

      {/* Revoke Invitation Confirm */}
      <ConfirmDialog
        open={Boolean(revokeTargetId)}
        onOpenChange={(open) => {
          if (!open) {
            setRevokeTargetId(null);
          }
        }}
        title="Revoke invitation"
        description="The invitation token will immediately become invalid and cannot be accepted."
        confirmLabel="Revoke invitation"
        destructive
        loading={revoking}
        onConfirm={handleRevokeConfirm}
      />
    </div>
  );
}
