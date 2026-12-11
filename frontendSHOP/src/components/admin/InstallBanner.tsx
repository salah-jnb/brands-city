import { Download, Share, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  canPromptInstall,
  isIOS,
  isStandalone,
  onInstallStateChange,
  promptInstall,
} from "@/lib/pwa";

const DISMISS_KEY = "bc_install_dismissed";

// Invite à installer l'admin comme application, tant qu'elle n'est pas installée.
// Android / Chrome : bouton d'installation. iPhone : marche à suivre (Safari n'a pas de bouton).
export function InstallBanner() {
  const [mode, setMode] = useState<"hidden" | "prompt" | "ios">("hidden");

  useEffect(() => {
    const update = () => {
      if (isStandalone() || localStorage.getItem(DISMISS_KEY)) return setMode("hidden");
      if (canPromptInstall()) return setMode("prompt");
      setMode(isIOS() ? "ios" : "hidden");
    };
    update();
    return onInstallStateChange(update);
  }, []);

  if (mode === "hidden") return null;

  const dismiss = () => {
    localStorage.setItem(DISMISS_KEY, "1");
    setMode("hidden");
  };

  return (
    <div className="mb-4 flex items-start gap-3 rounded-xl border border-border bg-background p-4">
      <img src="/icons/icon-192.png" alt="" className="h-10 w-10 shrink-0 rounded-lg" />
      <div className="min-w-0 flex-1">
        <p className="font-semibold">Installer l'application admin</p>
        {mode === "prompt" ? (
          <p className="mt-0.5 text-sm text-muted-foreground">
            Accès en un geste depuis l'écran d'accueil, et alertes à chaque commande.
          </p>
        ) : (
          <p className="mt-0.5 text-sm text-muted-foreground">
            Dans Safari, touchez <Share className="-mt-1 inline h-4 w-4" />{" "}
            <strong>Partager</strong>, puis <strong>« Sur l'écran d'accueil »</strong>.
          </p>
        )}
        {mode === "prompt" && (
          <Button size="sm" className="mt-3 gap-2" onClick={() => void promptInstall()}>
            <Download className="h-4 w-4" /> Installer
          </Button>
        )}
      </div>
      <button
        onClick={dismiss}
        className="-m-1 rounded-md p-1 text-muted-foreground hover:bg-secondary"
        aria-label="Masquer"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
