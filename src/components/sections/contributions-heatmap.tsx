import { Suspense } from "react";

import {
  GitHubContributions,
  GitHubContributionsFallback,
  GitHubContributionsError,
} from "@/components/github-contributions";
import { SectionShell } from "@/components/sections/section-shell";
import { getCachedContributions } from "@/lib/get-cached-contributions";

const GITHUB_USERNAME = "aaqifshafi";

export function ContributionsHeatmap() {
  const contributions = getCachedContributions(GITHUB_USERNAME);

  return (
    <SectionShell
      id="contributions"
      kicker="activity"
      title="Contributions"
      contentClassName="py-6 sm:py-8"
    >
      <div className="overflow-x-auto rounded-xl border border-border bg-surface/40 p-3 sm:p-4">
        <Suspense fallback={<GitHubContributionsFallback />}>
          <GitHubContributions
            contributions={contributions}
            githubProfileUrl={`https://github.com/${GITHUB_USERNAME}`}
            errorFallback={<GitHubContributionsError />}
          />
        </Suspense>
      </div>
    </SectionShell>
  );
}
