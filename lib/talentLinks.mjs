export const PROFILE_PATH = "/talenthub#my-profile";
const profileQuery = "?redirect=" + encodeURIComponent(PROFILE_PATH);

export const TALENT_SIGNUP = "/signup" + profileQuery;
export const TALENT_LOGIN = "/login" + profileQuery;

// Only carry this explicit intent across onboarding. Other flows keep the usual choice of next steps.
export function onboardingPath(destination) {
  return destination === PROFILE_PATH ? "/onboarding?source=talenthub" : "/onboarding";
}

export function signupCallbackPath(destination) {
  return destination === PROFILE_PATH ? "/auth/callback" + profileQuery : "/auth/callback";
}
