import { useState } from "react";
import { Show, useClerk } from "@clerk/react";
import LandingExperience from "./LandingExperience";
import CallStack from "./CallStack";

function ClerkGate({ children }) {
  const { openSignIn } = useClerk();
  const [previewLanguage, setPreviewLanguage] = useState("C");

  return (
    <>
      <Show when="signed-in">
        {children}
        <CallStack />
      </Show>
      <Show when="signed-out">
        <LandingExperience
          language={previewLanguage}
          onSelectLanguage={setPreviewLanguage}
          onLaunch={() => openSignIn()}
        />
      </Show>
    </>
  );
}

export default ClerkGate;
