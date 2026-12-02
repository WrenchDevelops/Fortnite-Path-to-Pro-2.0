/** Firebase rule: new-site onboarding is done only when both flags are true. */
export function isWebsiteOnboardingComplete(value: { onboardingComplete?: unknown; websiteOnboardingComplete?: unknown } | null | undefined) {
  return value?.onboardingComplete === true && value?.websiteOnboardingComplete === true;
}
