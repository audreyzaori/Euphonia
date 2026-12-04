import { useEffect, useRef, useState } from "react";
import { FiDownload, FiTrash2 } from "react-icons/fi";
import { ThemePicker } from "./ThemePicker";
import { InputDevicePicker } from "./InputDevicePicker";
import { t } from "../i18n";

const GUIDE_STEPS = [
  [t("Go to Google AI Studio"), "aistudio.google.com/apikey"],
  [t("Sign in with a Google account"), ""],
  [t("Click \"Create API key\""), ""],
  [t("Copy the key and paste it below"), ""],
] as const;

export function OnboardingModal({
  open,
  onClose,
  onAllDeleted,
}: {
  open: boolean;
  onClose: () => void;
  onAllDeleted: () => void;
}) {
  const [key, setKey] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleteConfirming, setDeleteConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportPath, setExportPath] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const prevFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    prevFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeBtnRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      prevFocusRef.current?.focus();
    };
  }, [open, onClose]);

  if (!open) return null;

  async function save() {
    if (!key.trim()) return;
    setSaving(true);
    setError(null);
    try {
      await window.euphonia.settings.setKey(key.trim());
      setSaving(false);
      onClose();
    } catch (err) {
      setSaving(false);
      setError(
        err instanceof Error
          ? err.message
          : t("couldn't save key — check that encryption is available")
      );
    }
  }

  async function exportBackup() {
    setExporting(true);
    setExportError(null);
    setExportPath(null);
    try {
      const result = await window.euphonia.exportRecordings();
      setExporting(false);
      if (!result.canceled && result.path) setExportPath(result.path);
    } catch (err) {
      setExporting(false);
      setExportError(
        err instanceof Error ? err.message : t("couldn't export recordings")
      );
    }
  }

  async function deleteAll() {
    setDeleting(true);
    setDeleteError(null);
    try {
      await window.euphonia.deleteAllRecordings();
      setDeleting(false);
      setDeleteConfirming(false);
      onAllDeleted();
    } catch (err) {
      setDeleting(false);
      setDeleteError(
        err instanceof Error ? err.message : t("couldn't delete recordings")
      );
    }
  }

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal onboarding">
        <h2 id="onboarding-title">{t("Settings")}</h2>
        <ThemePicker />
        <InputDevicePicker />
        <h3>{t("Gemini key (optional)")}</h3>
        <p>
          {t("Euphonia already writes a short insight for every take — no setup needed. Add a free Gemini key for a richer, more personalized version instead:")}
        </p>
        <ol>
          {GUIDE_STEPS.map(([step, link], i) => (
            <li key={i}>
              {step}
              {link && (
                <>
                  {" — "}
                  <a href={`https://${link}`} target="_blank" rel="noreferrer">
                    {link}
                  </a>
                </>
              )}
            </li>
          ))}
        </ol>
        <input
          type="password"
          autoComplete="off"
          spellCheck={false}
          aria-label={t("paste your API key here")}
          placeholder={t("paste your API key here")}
          value={key}
          onChange={(e) => setKey(e.target.value)}
          disabled={saving}
        />
        {error && <p className="modal-error" role="alert">{error}</p>}
        <div className="modal-actions">
          <button type="button" ref={closeBtnRef} onClick={onClose}>{t("close")}</button>
          <button type="button" onClick={save} disabled={saving || !key.trim()}>
            {saving ? t("saving…") : t("save key")}
          </button>
        </div>

        <div className="backup-zone">
          <p className="danger-zone-label">{t("back up")}</p>
          <button type="button" className="backup-btn" onClick={exportBackup} disabled={exporting}>
            <FiDownload aria-hidden="true" /> {exporting ? t("saving…") : t("export all recordings")}
          </button>
          {exportPath && <p className="backup-success">{t("saved to {path}", { path: exportPath })}</p>}
          {exportError && <p className="modal-error" role="alert">{exportError}</p>}
        </div>

        <div className="danger-zone">
          <p className="danger-zone-label">{t("danger zone")}</p>
          {!deleteConfirming ? (
            <button type="button" className="danger-btn" onClick={() => setDeleteConfirming(true)}>
              <FiTrash2 aria-hidden="true" /> {t("delete all recordings")}
            </button>
          ) : (
            <div className="danger-confirm">
              <span>{t("delete every recording? this can't be undone — export a backup above first if you want to keep them.")}</span>
              <button type="button" className="rec-confirm-yes" onClick={deleteAll} disabled={deleting}>
                {deleting ? t("deleting…") : t("yes, delete everything")}
              </button>
              <button
                type="button"
                className="rec-confirm-no"
                onClick={() => setDeleteConfirming(false)}
                disabled={deleting}
              >
                {t("cancel")}
              </button>
            </div>
          )}
          {deleteError && <p className="modal-error" role="alert">{deleteError}</p>}
        </div>
      </div>
    </div>
  );
}
