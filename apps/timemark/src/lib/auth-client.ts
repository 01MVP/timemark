import { createAuthClient } from "better-auth/react";
import { phoneNumberClient } from "better-auth/client/plugins";

function resolveAuthBaseURL() {
	if (typeof window !== "undefined") {
		return window.location.origin;
	}

	return (
		process.env.NEXT_PUBLIC_SITE_URL || process.env.BETTER_AUTH_URL || "http://localhost:3001"
	);
}

export const authClient = createAuthClient({
	baseURL: resolveAuthBaseURL(),
	plugins: [phoneNumberClient()],
});

export const { useSession, signOut } = authClient;
