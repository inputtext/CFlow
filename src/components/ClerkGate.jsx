import { Show, SignIn, SignUp, UserButton } from "@clerk/react";
import ThemeToggle from "./ThemeToggle";

export default function ClerkGate({ children }) {
  const signup = new URLSearchParams(location.search).has("signup");
  return (
    <>
      <header className="bar">
        <a href="/" className="brand" aria-label="C·FLOW home"><img src="/favicon.svg" alt="" />C·FLOW</a>
        <ThemeToggle />
        <Show when="signed-in"><UserButton /></Show>
      </header>
      <Show when="signed-in">{children}</Show>
      <Show when="signed-out">
        <main className="grid place-items-center py-6">
          {signup ? <SignUp routing="hash" fallbackRedirectUrl="/auth" /> :
            <SignIn routing="hash" fallbackRedirectUrl={location.pathname + location.search} />}
        </main>
      </Show>
    </>
  );
}
