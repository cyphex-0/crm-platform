"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  countryCodeSchema,
  currencyCodeSchema,
  ianaTimezoneSchema,
  percentageStringSchema,
  positiveRateStringSchema,
  slugSchema,
} from "@bizpilot/shared";
import { Upload } from "lucide-react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { OrgLogoImage } from "../../../components/layout/org-logo-image";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ErrorFallback,
  Input,
  SelectField,
  SkeletonTable,
} from "../../../components/ui";
import {
  RepVisibilityScope,
  useOrganizationSettingsQuery,
  useUpdateOrganizationProfileMutation,
  useUpdateOrganizationSettingsMutation,
  useUpsertCurrencyRateMutation,
} from "../../../graphql/generated";
import { Permission, hasPermission } from "../../../lib/permissions";
import { apiFetch, RestClientError } from "../../../lib/rest-client";
import { useAuth } from "../../../providers/auth-provider";
import { useToast } from "../../../providers/toast-provider";

const profileFormSchema = z.object({
  name: z.string().trim().min(2, "Organization name is required").max(160),
  slug: slugSchema,
});

const settingsFormSchema = z
  .object({
    defaultCurrency: currencyCodeSchema,
    defaultTaxRate: percentageStringSchema,
    timezone: ianaTimezoneSchema,
    defaultPhoneCountry: countryCodeSchema,
    fiscalYearStartMonth: z.coerce.number().int().min(1).max(12),
    repVisibilityScope: z.nativeEnum(RepVisibilityScope),
    staleDealInactivityDays: z.coerce.number().int().min(1).max(365),
    staleDealStageDays: z.coerce.number().int().min(1).max(365),
    taskReminderLeadMinutes: z.coerce.number().int().min(1).max(1440),
    renewalAlertLeadDaysCsv: z.string().trim().min(1, "Provide at least one lead day"),
    leadScoreHotThreshold: z.coerce.number().int().min(1).max(100),
    leadScoreWarmThreshold: z.coerce.number().int().min(0).max(99),
    activityOutcomeTagsCsv: z.string().trim().min(1, "Provide at least one outcome tag"),
    repMaxDiscountPercent: percentageStringSchema,
    managerMaxDiscountPercent: percentageStringSchema,
    repCanReopenClosedDeals: z.boolean(),
  })
  .refine((data) => data.leadScoreWarmThreshold < data.leadScoreHotThreshold, {
    path: ["leadScoreWarmThreshold"],
    message: "Warm threshold must be strictly less than Hot threshold",
  });

const currencyRateSchema = z.object({
  currencyCode: currencyCodeSchema,
  rateToBase: positiveRateStringSchema,
});

type ProfileFormValues = z.infer<typeof profileFormSchema>;
type SettingsFormValues = z.infer<typeof settingsFormSchema>;
type CurrencyRateValues = z.infer<typeof currencyRateSchema>;

export default function SettingsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const canManage = user ? hasPermission(user.role, Permission.ORG_SETTINGS_MANAGE) : false;

  const { data, loading, error, refetch } = useOrganizationSettingsQuery();
  const [updateProfile, { loading: savingProfile }] = useUpdateOrganizationProfileMutation();
  const [updateSettings, { loading: savingSettings }] = useUpdateOrganizationSettingsMutation();
  const [upsertRate, { loading: savingRate }] = useUpsertCurrencyRateMutation();

  const [uploadingLogo, setUploadingLogo] = useState(false);

  const profileForm = useForm<ProfileFormValues>({
    resolver: zodResolver(profileFormSchema),
    defaultValues: { name: "", slug: "" },
  });

  const settingsForm = useForm<SettingsFormValues>({
    resolver: zodResolver(settingsFormSchema),
    defaultValues: {
      defaultCurrency: "USD",
      defaultTaxRate: "0.00",
      timezone: "UTC",
      defaultPhoneCountry: "US",
      fiscalYearStartMonth: 1,
      repVisibilityScope: RepVisibilityScope.OwnAssigned,
      staleDealInactivityDays: 7,
      staleDealStageDays: 14,
      taskReminderLeadMinutes: 15,
      renewalAlertLeadDaysCsv: "30, 14, 7",
      leadScoreHotThreshold: 75,
      leadScoreWarmThreshold: 40,
      activityOutcomeTagsCsv: "Answered, Voicemail",
      repMaxDiscountPercent: "10.00",
      managerMaxDiscountPercent: "25.00",
      repCanReopenClosedDeals: false,
    },
  });

  const rateForm = useForm<CurrencyRateValues>({
    resolver: zodResolver(currencyRateSchema),
    defaultValues: { currencyCode: "", rateToBase: "1.000000" },
  });

  useEffect(() => {
    if (data?.organizationProfile) {
      profileForm.reset({
        name: data.organizationProfile.name,
        slug: data.organizationProfile.slug,
      });
    }
    if (data?.organizationSettings) {
      const s = data.organizationSettings;
      settingsForm.reset({
        defaultCurrency: s.defaultCurrency,
        defaultTaxRate: s.defaultTaxRate,
        timezone: s.timezone,
        defaultPhoneCountry: s.defaultPhoneCountry,
        fiscalYearStartMonth: s.fiscalYearStartMonth,
        repVisibilityScope: s.repVisibilityScope,
        staleDealInactivityDays: s.staleDealInactivityDays,
        staleDealStageDays: s.staleDealStageDays,
        taskReminderLeadMinutes: s.taskReminderLeadMinutes,
        renewalAlertLeadDaysCsv: s.renewalAlertLeadDaysJson.join(", "),
        leadScoreHotThreshold: s.leadScoreHotThreshold,
        leadScoreWarmThreshold: s.leadScoreWarmThreshold,
        activityOutcomeTagsCsv: s.activityOutcomeTagsJson.join(", "),
        repMaxDiscountPercent: s.rolePoliciesJson.repMaxDiscountPercent,
        managerMaxDiscountPercent: s.rolePoliciesJson.managerMaxDiscountPercent,
        repCanReopenClosedDeals: s.rolePoliciesJson.repCanReopenClosedDeals,
      });
    }
  }, [data, profileForm, settingsForm]);

  if (loading && !data) {
    return <SkeletonTable rows={6} columns={3} />;
  }

  if (error || !data) {
    return (
      <ErrorFallback
        title="Unable to load organization settings"
        message={error?.message ?? "Please retry."}
        onRetry={() => void refetch()}
      />
    );
  }

  const org = data.organizationProfile;
  const settings = data.organizationSettings;

  const handleSaveProfile = async (values: ProfileFormValues) => {
    try {
      await updateProfile({
        variables: { input: values },
        refetchQueries: ["OrganizationSettings", "WorkspaceSummary"],
      });
      showToast({ title: "Organization profile updated", variant: "success" });
    } catch (err) {
      showToast({
        title: "Failed to update profile",
        description: err instanceof Error ? err.message : undefined,
        variant: "error",
      });
    }
  };

  const handleUploadLogo = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) {
      return;
    }

    const formData = new FormData();
    formData.append("logo", file);

    setUploadingLogo(true);
    try {
      await apiFetch("/api/v1/organizations/logo", {
        method: "POST",
        body: formData,
      });
      await refetch();
      showToast({ title: "Organization logo updated", variant: "success" });
    } catch (err) {
      const message = err instanceof RestClientError ? err.message : "Logo upload failed";
      showToast({ title: "Logo upload rejected", description: message, variant: "error" });
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleSaveSettings = async (values: SettingsFormValues) => {
    const renewalDays = values.renewalAlertLeadDaysCsv
      .split(",")
      .map((part) => Number.parseInt(part.trim(), 10))
      .filter((num) => Number.isInteger(num) && num >= 1 && num <= 365);

    if (renewalDays.length === 0) {
      settingsForm.setError("renewalAlertLeadDaysCsv", {
        message: "Enter comma-separated positive integers (e.g. 30, 14, 7)",
      });
      return;
    }

    const outcomeTags = values.activityOutcomeTagsCsv
      .split(",")
      .map((part) => part.trim())
      .filter((tag) => tag.length > 0);

    if (outcomeTags.length === 0) {
      settingsForm.setError("activityOutcomeTagsCsv", {
        message: "Enter at least one outcome tag",
      });
      return;
    }

    try {
      await updateSettings({
        variables: {
          input: {
            defaultCurrency: values.defaultCurrency,
            defaultTaxRate: values.defaultTaxRate,
            timezone: values.timezone,
            defaultPhoneCountry: values.defaultPhoneCountry,
            fiscalYearStartMonth: values.fiscalYearStartMonth,
            repVisibilityScope: values.repVisibilityScope,
            staleDealInactivityDays: values.staleDealInactivityDays,
            staleDealStageDays: values.staleDealStageDays,
            taskReminderLeadMinutes: values.taskReminderLeadMinutes,
            renewalAlertLeadDaysJson: renewalDays,
            leadScoreHotThreshold: values.leadScoreHotThreshold,
            leadScoreWarmThreshold: values.leadScoreWarmThreshold,
            activityOutcomeTagsJson: outcomeTags,
            rolePoliciesJson: {
              repMaxDiscountPercent: values.repMaxDiscountPercent,
              managerMaxDiscountPercent: values.managerMaxDiscountPercent,
              repCanReopenClosedDeals: values.repCanReopenClosedDeals,
            },
          },
        },
      });
      showToast({ title: "Workspace settings saved", variant: "success" });
    } catch (err) {
      showToast({
        title: "Failed to save settings",
        description: err instanceof Error ? err.message : undefined,
        variant: "error",
      });
    }
  };

  const handleUpsertRate = async (values: CurrencyRateValues) => {
    try {
      await upsertRate({
        variables: { input: values },
        refetchQueries: ["OrganizationSettings"],
      });
      rateForm.reset({ currencyCode: "", rateToBase: "1.000000" });
      showToast({
        title: "Exchange rate saved",
        description: `${values.currencyCode} → ${settings.defaultCurrency}`,
        variant: "success",
      });
    } catch (err) {
      showToast({
        title: "Failed to save exchange rate",
        description: err instanceof Error ? err.message : undefined,
        variant: "error",
      });
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Workspace Settings
          </h1>
          <p className="text-sm text-muted-foreground">
            Configure organization branding, regional tax & currency defaults, and governance rules.
          </p>
        </div>
        {!canManage ? <Badge variant="neutral">Read-only access</Badge> : null}
      </header>

      {/* Organization Profile & Logo */}
      <Card>
        <CardHeader>
          <CardTitle>Organization Profile & Branding</CardTitle>
          <CardDescription>
            Company name, URL slug, and private S3-backed logo (PNG, JPEG, or WebP).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex flex-wrap items-center gap-4">
            <OrgLogoImage
              organizationName={org.name}
              hasLogo={org.hasLogo}
              cacheKey={org.logoStorageKey ?? org.updatedAt}
              size="lg"
            />
            <div className="space-y-2">
              <p className="text-sm font-medium text-foreground">Workspace logo</p>
              {canManage ? (
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-border bg-card px-3 py-1.5 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-within:ring-2 focus-within:ring-primary">
                  <Upload className="h-4 w-4" aria-hidden="true" />
                  <span>{uploadingLogo ? "Uploading…" : "Upload logo"}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    disabled={uploadingLogo}
                    onChange={(e) => void handleUploadLogo(e)}
                    className="sr-only"
                  />
                </label>
              ) : (
                <p className="text-xs text-muted-foreground">Only Admins can upload a logo.</p>
              )}
            </div>
          </div>

          <form
            onSubmit={(e) => void profileForm.handleSubmit(handleSaveProfile)(e)}
            className="grid gap-4 sm:grid-cols-2"
          >
            <div className="space-y-1.5">
              <label htmlFor="org-name" className="block text-sm font-medium">
                Organization name
              </label>
              <Input
                id="org-name"
                disabled={!canManage}
                hasError={Boolean(profileForm.formState.errors.name)}
                {...profileForm.register("name")}
              />
              {profileForm.formState.errors.name ? (
                <p className="text-xs text-destructive">
                  {profileForm.formState.errors.name.message}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="org-slug" className="block text-sm font-medium">
                Workspace slug
              </label>
              <Input
                id="org-slug"
                spellCheck={false}
                disabled={!canManage}
                hasError={Boolean(profileForm.formState.errors.slug)}
                {...profileForm.register("slug")}
              />
              {profileForm.formState.errors.slug ? (
                <p className="text-xs text-destructive">
                  {profileForm.formState.errors.slug.message}
                </p>
              ) : null}
            </div>

            {canManage ? (
              <div className="sm:col-span-2">
                <Button type="submit" disabled={savingProfile}>
                  {savingProfile ? "Saving profile…" : "Save profile"}
                </Button>
              </div>
            ) : null}
          </form>
        </CardContent>
      </Card>

      {/* General Settings, Thresholds & Policies */}
      <Card>
        <CardHeader>
          <CardTitle>Regional Defaults, Thresholds & Role Policies</CardTitle>
          <CardDescription>
            Every workspace calculation, scoring tier, and permission policy reads directly from
            these persisted settings.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={(e) => void settingsForm.handleSubmit(handleSaveSettings)(e)}
            className="space-y-6"
          >
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <label htmlFor="set-currency" className="block text-sm font-medium">
                  Default currency (ISO-4217)
                </label>
                <Input
                  id="set-currency"
                  maxLength={3}
                  disabled={!canManage}
                  hasError={Boolean(settingsForm.formState.errors.defaultCurrency)}
                  {...settingsForm.register("defaultCurrency")}
                />
                {settingsForm.formState.errors.defaultCurrency ? (
                  <p className="text-xs text-destructive">
                    {settingsForm.formState.errors.defaultCurrency.message}
                  </p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="set-tax" className="block text-sm font-medium">
                  Default tax rate (%)
                </label>
                <Input
                  id="set-tax"
                  inputMode="decimal"
                  disabled={!canManage}
                  hasError={Boolean(settingsForm.formState.errors.defaultTaxRate)}
                  {...settingsForm.register("defaultTaxRate")}
                />
                {settingsForm.formState.errors.defaultTaxRate ? (
                  <p className="text-xs text-destructive">
                    {settingsForm.formState.errors.defaultTaxRate.message}
                  </p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="set-timezone" className="block text-sm font-medium">
                  Timezone (IANA)
                </label>
                <Input
                  id="set-timezone"
                  spellCheck={false}
                  disabled={!canManage}
                  hasError={Boolean(settingsForm.formState.errors.timezone)}
                  {...settingsForm.register("timezone")}
                />
                {settingsForm.formState.errors.timezone ? (
                  <p className="text-xs text-destructive">
                    {settingsForm.formState.errors.timezone.message}
                  </p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="set-country" className="block text-sm font-medium">
                  Default phone country (ISO-2)
                </label>
                <Input
                  id="set-country"
                  maxLength={2}
                  disabled={!canManage}
                  hasError={Boolean(settingsForm.formState.errors.defaultPhoneCountry)}
                  {...settingsForm.register("defaultPhoneCountry")}
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="set-fiscal" className="block text-sm font-medium">
                  Fiscal year start month (1–12)
                </label>
                <Input
                  id="set-fiscal"
                  type="number"
                  min={1}
                  max={12}
                  disabled={!canManage}
                  {...settingsForm.register("fiscalYearStartMonth")}
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="set-scope" className="block text-sm font-medium">
                  Rep visibility scope
                </label>
                <SelectField
                  id="set-scope"
                  disabled={!canManage}
                  {...settingsForm.register("repVisibilityScope")}
                >
                  <option value={RepVisibilityScope.OwnAssigned}>Own assigned only</option>
                  <option value={RepVisibilityScope.TeamAll}>Team-wide visibility</option>
                </SelectField>
              </div>
            </div>

            <div className="grid gap-4 border-t border-border pt-6 sm:grid-cols-3">
              <div className="space-y-1.5">
                <label htmlFor="set-stale-inactivity" className="block text-sm font-medium">
                  Stale deal inactivity (days)
                </label>
                <Input
                  id="set-stale-inactivity"
                  type="number"
                  min={1}
                  disabled={!canManage}
                  {...settingsForm.register("staleDealInactivityDays")}
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="set-stale-stage" className="block text-sm font-medium">
                  Stale deal in stage (days)
                </label>
                <Input
                  id="set-stale-stage"
                  type="number"
                  min={1}
                  disabled={!canManage}
                  {...settingsForm.register("staleDealStageDays")}
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="set-reminder" className="block text-sm font-medium">
                  Task reminder lead (minutes)
                </label>
                <Input
                  id="set-reminder"
                  type="number"
                  min={1}
                  disabled={!canManage}
                  {...settingsForm.register("taskReminderLeadMinutes")}
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="set-hot" className="block text-sm font-medium">
                  Lead score Hot threshold
                </label>
                <Input
                  id="set-hot"
                  type="number"
                  min={1}
                  max={100}
                  disabled={!canManage}
                  {...settingsForm.register("leadScoreHotThreshold")}
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="set-warm" className="block text-sm font-medium">
                  Lead score Warm threshold
                </label>
                <Input
                  id="set-warm"
                  type="number"
                  min={0}
                  max={99}
                  disabled={!canManage}
                  hasError={Boolean(settingsForm.formState.errors.leadScoreWarmThreshold)}
                  {...settingsForm.register("leadScoreWarmThreshold")}
                />
                {settingsForm.formState.errors.leadScoreWarmThreshold ? (
                  <p className="text-xs text-destructive">
                    {settingsForm.formState.errors.leadScoreWarmThreshold.message}
                  </p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="set-renewals" className="block text-sm font-medium">
                  Renewal alert lead days
                </label>
                <Input
                  id="set-renewals"
                  disabled={!canManage}
                  placeholder="30, 14, 7…"
                  hasError={Boolean(settingsForm.formState.errors.renewalAlertLeadDaysCsv)}
                  {...settingsForm.register("renewalAlertLeadDaysCsv")}
                />
              </div>
            </div>

            <div className="grid gap-4 border-t border-border pt-6 sm:grid-cols-3">
              <div className="space-y-1.5 sm:col-span-3">
                <label htmlFor="set-outcomes" className="block text-sm font-medium">
                  Activity outcome tags (comma-separated)
                </label>
                <Input
                  id="set-outcomes"
                  disabled={!canManage}
                  hasError={Boolean(settingsForm.formState.errors.activityOutcomeTagsCsv)}
                  {...settingsForm.register("activityOutcomeTagsCsv")}
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="set-rep-disc" className="block text-sm font-medium">
                  Rep max discount (%)
                </label>
                <Input
                  id="set-rep-disc"
                  inputMode="decimal"
                  disabled={!canManage}
                  {...settingsForm.register("repMaxDiscountPercent")}
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="set-mgr-disc" className="block text-sm font-medium">
                  Manager max discount (%)
                </label>
                <Input
                  id="set-mgr-disc"
                  inputMode="decimal"
                  disabled={!canManage}
                  {...settingsForm.register("managerMaxDiscountPercent")}
                />
              </div>

              <div className="flex items-end pb-2">
                <label className="flex cursor-pointer items-center gap-2.5 text-sm text-foreground">
                  <input
                    type="checkbox"
                    disabled={!canManage}
                    className="h-4 w-4 rounded border-border text-primary focus:ring-2 focus:ring-primary"
                    {...settingsForm.register("repCanReopenClosedDeals")}
                  />
                  <span>Reps can reopen closed deals</span>
                </label>
              </div>
            </div>

            {canManage ? (
              <div>
                <Button type="submit" disabled={savingSettings}>
                  {savingSettings ? "Saving settings…" : "Save workspace settings"}
                </Button>
              </div>
            ) : null}
          </form>
        </CardContent>
      </Card>

      {/* Currency Exchange Rates */}
      <Card>
        <CardHeader>
          <CardTitle>Currency Exchange Rates (Base: {settings.defaultCurrency})</CardTitle>
          <CardDescription>
            Rates convert foreign-currency deals and quotations to your workspace base currency with
            exact Decimal precision.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="overflow-x-auto rounded-md border border-border">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-muted/50 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Currency</th>
                  <th className="px-4 py-2.5 font-medium">Rate to {settings.defaultCurrency}</th>
                  <th className="px-4 py-2.5 font-medium">Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {settings.currencyRates.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="px-4 py-4 text-sm text-muted-foreground">
                      No foreign currency rates configured yet. Base currency{" "}
                      {settings.defaultCurrency} defaults to 1.000000.
                    </td>
                  </tr>
                ) : (
                  settings.currencyRates.map((rate) => (
                    <tr key={rate.id}>
                      <td className="px-4 py-2.5 font-medium">{rate.currencyCode}</td>
                      <td className="px-4 py-2.5 tabular-nums">{rate.rateToBase}</td>
                      <td className="px-4 py-2.5 tabular-nums text-muted-foreground">
                        {new Intl.DateTimeFormat(undefined, {
                          dateStyle: "medium",
                          timeStyle: "short",
                        }).format(new Date(rate.updatedAt))}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {canManage ? (
            <form
              onSubmit={(e) => void rateForm.handleSubmit(handleUpsertRate)(e)}
              className="flex flex-wrap items-end gap-3"
            >
              <div className="w-36 space-y-1.5">
                <label htmlFor="rate-code" className="block text-xs font-medium">
                  Currency code
                </label>
                <Input
                  id="rate-code"
                  maxLength={3}
                  placeholder="EUR…"
                  hasError={Boolean(rateForm.formState.errors.currencyCode)}
                  {...rateForm.register("currencyCode")}
                />
              </div>

              <div className="w-48 space-y-1.5">
                <label htmlFor="rate-val" className="block text-xs font-medium">
                  Rate to {settings.defaultCurrency}
                </label>
                <Input
                  id="rate-val"
                  inputMode="decimal"
                  placeholder="1.085000…"
                  hasError={Boolean(rateForm.formState.errors.rateToBase)}
                  {...rateForm.register("rateToBase")}
                />
              </div>

              <Button type="submit" variant="secondary" disabled={savingRate}>
                {savingRate ? "Saving rate…" : "Save exchange rate"}
              </Button>
            </form>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
