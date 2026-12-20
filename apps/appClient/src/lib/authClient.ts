import { createAuthClient } from "better-auth/react";
import { anonymousClient } from "better-auth/client/plugins";

// use same origin in production and local server in development
const baseURL = import.meta.env.PROD ? undefined : "http://localhost:9208";

export const authClient = createAuthClient({
  baseURL,
  plugins: [anonymousClient()],
});

export const { useSession, signIn, signUp, signOut } = authClient;
