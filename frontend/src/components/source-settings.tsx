import { useEffect, useState } from "react";
import { Check, Loader2 } from "lucide-react";
import { z } from "zod";
import { call } from "../contracts";
import { useI18n } from "../i18n/runtime";
import { Input } from "./ui/input";
import { Button } from "./ui/button";

const status = z.enum([
  "public",
  "saved",
  "environment",
  "missing",
  "unreadable",
]);
const sources = z.object({ bing: status, unsplash: status, pixabay: status });
const names = { bing: "Bing", unsplash: "Unsplash", pixabay: "Pixabay" };
type Provider = keyof typeof names;
type Action = "save" | "clear" | "test";
const errors = [
  "INVALID_KEY",
  "MISSING_KEY",
  "KEY_STORAGE",
  "TIMEOUT",
  "RATE_LIMITED",
  "NETWORK_ERROR",
];

function SourceRow({
  source,
  initial,
}: {
  source: Provider;
  initial: z.infer<typeof status>;
}) {
  const { t } = useI18n();
  const [state, setState] = useState(initial);
  const [draft, change] = useState("");
  const [busy, setBusy] = useState<Action>();
  const [result, show] = useState("");
  const name = names[source];
  const requiresKey = source !== "bing";
  const label = name + (source === "unsplash" ? " Access Key" : " API Key");
  async function run(action: Action) {
    if (busy) return;
    setBusy(action);
    show("");
    try {
      if (action === "test") {
        await call(z.unknown(), "TestSource", source, draft.trim());
        show("connected");
      } else {
        const updated =
          action === "save"
            ? await call(status, "SaveSourceKey", source, draft.trim())
            : await call(status, "ClearSourceKey", source);
        setState(updated);
        change("");
      }
    } catch (error) {
      // 只显示允许的错误类别，不显示原始异常和请求内容。
      show(errors.find((code) => String(error).includes(code)) ?? "failed");
    } finally {
      setBusy(undefined);
    }
  }
  const actionButton = (action: Action, disabled = false) => (
    <Button
      type="button"
      size="sm"
      variant={action === "save" ? "default" : "outline"}
      disabled={!!busy || disabled}
      aria-label={t("sourceKeys." + action) + " " + name}
      onClick={() => void run(action)}
    >
      {busy === action && (
        <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
      )}
      {t(
        "sourceKeys." +
          (action === "test" && busy === action ? "testing" : action),
      )}
    </Button>
  );
  return (
    <div className="flex flex-wrap items-center gap-2 py-3">
      <div className="w-40 shrink-0">
        <div className="text-sm font-medium">{name}</div>
        <span className="text-xs text-muted-foreground">
          {t("sourceKeys." + state)}
        </span>
      </div>
      {requiresKey && (
        <Input
          aria-label={label}
          placeholder={label}
          type="password"
          autoComplete="new-password"
          spellCheck={false}
          className="h-9 min-w-40 flex-1 text-xs"
          disabled={!!busy}
          value={draft}
          onChange={(e) => {
            change(e.currentTarget.value);
            show("");
          }}
        />
      )}
      <div className="ml-auto flex items-center gap-2">
        {actionButton("test")}
        {requiresKey && actionButton("save", !draft.trim())}
        {requiresKey &&
          actionButton("clear", state !== "saved" && state !== "unreadable")}
      </div>
      {result && (
        <div
          role="status"
          className={
            "flex w-full items-center gap-1 text-xs " +
            (result === "connected" ? "text-primary" : "text-destructive")
          }
        >
          {result === "connected" && <Check className="h-3 w-3" />}
          {t("sourceKeys." + result)}
        </div>
      )}
    </div>
  );
}
export function SourceSettings() {
  const { t } = useI18n();
  const [values, set] = useState<z.infer<typeof sources>>();
  const [failed, fail] = useState(false);
  useEffect(() => {
    let active = true;
    void call(sources, "SourceStatus")
      .then((v) => {
        if (active) set(v);
      })
      .catch(() => {
        if (active) fail(true);
      });
    return () => {
      active = false;
    };
  }, []);
  if (!values)
    return (
      <p className="text-xs text-muted-foreground">
        {failed ? t("sourceKeys.failed") : "…"}
      </p>
    );
  return (
    <>
      <div className="divide-y divide-border/60">
        {(["bing", "unsplash", "pixabay"] as const).map((source) => (
          <SourceRow key={source} source={source} initial={values[source]} />
        ))}
      </div>
      <p className="text-2xs text-muted-foreground">
        {t("sourceKeys.fallback")}
      </p>
    </>
  );
}
