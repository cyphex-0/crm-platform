import { Suspense } from "react";
import { GoogleSetupForm } from "../../../../components/auth/google-setup-form";
import { Card, CardContent } from "../../../../components/ui";

export default function GoogleSetupPage() {
  return (
    <Suspense
      fallback={
        <Card>
          <CardContent className="p-6 text-sm text-muted-foreground">
            Loading workspace setup…
          </CardContent>
        </Card>
      }
    >
      <GoogleSetupForm />
    </Suspense>
  );
}
