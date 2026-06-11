"use client";
import { useState, useTransition } from "react";
import { useAuth, useClerk } from "@clerk/nextjs";
import { Download, ShieldAlert, Trash2 } from "lucide-react";
import { useLanguage } from "@/components/providers/language-provider";
import { deleteMyAccount, downloadMyDataExport } from "@/lib/api";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
const CONFIRM_WORD =
  "DELETE"; /** * Candidate-facing GDPR self-service: export a full data copy (Articles 15/20) * and request account anonymization (Article 17, soft-delete). Both call the * session-scoped /users/me endpoints — no id is ever passed from the client. */
export function DataPrivacyCard() {
  const { t } = useLanguage();
  const { getToken } = useAuth();
  const { signOut } = useClerk();
  const [exporting, startExport] = useTransition();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [deleting, startDelete] = useTransition();
  const [deleted, setDeleted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const exportData = () => {
    setError(null);
    startExport(async () => {
      try {
        const token = await getToken();
        if (!token) throw new Error("Not authenticated");
        await downloadMyDataExport(token);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Export failed");
      }
    });
  };
  const confirmDelete = () => {
    setError(null);
    startDelete(async () => {
      try {
        const token = await getToken();
        if (!token) throw new Error("Not authenticated");
        await deleteMyAccount(token);
        setDeleted(true);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Delete failed");
      }
    });
  };
  return (
    <Card className="border-destructive/30">
      {" "}
      <CardHeader>
        {" "}
        <div className="flex items-center gap-3">
          {" "}
          <div className="flex h-9 w-9 items-center justify-center rounded-sm border border-destructive/20 bg-destructive/10 text-destructive">
            {" "}
            <ShieldAlert className="h-4 w-4" />{" "}
          </div>{" "}
          <div>
            {" "}
            <CardTitle>{t("settings.privacy.title")}</CardTitle>{" "}
            <CardDescription>
              {t("settings.privacy.description")}
            </CardDescription>{" "}
          </div>{" "}
        </div>{" "}
      </CardHeader>{" "}
      <CardContent className="space-y-5">
        {" "}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          {" "}
          <p className="max-w-md text-sm text-muted-foreground">
            {" "}
            {t("settings.privacy.exportHelp")}{" "}
          </p>{" "}
          <Button variant="outline" onClick={exportData} disabled={exporting}>
            {" "}
            <Download className="mr-1.5 h-4 w-4" />{" "}
            {exporting
              ? t("settings.privacy.exporting")
              : t("settings.privacy.export")}</Button>{" "}
        </div>{" "}
        <div className="flex flex-col gap-2 border-t border-border pt-5 sm:flex-row sm:items-center sm:justify-between">
          {" "}
          <p className="max-w-md text-sm text-muted-foreground">
            {" "}
            {t("settings.privacy.deleteHelp")}{" "}
          </p>{" "}
          <Button
            variant="destructive"
            onClick={() => {
              setConfirmText("");
              setDeleted(false);
              setError(null);
              setDialogOpen(true);
            }}
          >
            {" "}
            <Trash2 className="mr-1.5 h-4 w-4" />{" "}
            {t("settings.privacy.delete")}</Button>{" "}
        </div>{" "}
        {error && (
          <p className="text-xs text-red-600 dark:text-red-400">{error}</p>
        )}{" "}
      </CardContent>{" "}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        {" "}
        <DialogContent>
          {" "}
          <DialogHeader>
            {" "}
            <DialogTitle>
              {t("settings.privacy.deleteConfirmTitle")}
            </DialogTitle>{" "}
            <DialogDescription>
              {" "}
              {deleted
                ? t("settings.privacy.deleted")
                : t("settings.privacy.deleteConfirmBody")}{" "}
            </DialogDescription>{" "}
          </DialogHeader>{" "}
          {!deleted && (
            <div className="space-y-2">
              {" "}
              <label htmlFor="confirm-delete" className="sr-only">
                {" "}
                {t("settings.privacy.deleteConfirmPlaceholder")}{" "}
              </label>{" "}
              <Input
                id="confirm-delete"
                value={confirmText}
                disabled={deleting}
                autoComplete="off"
                placeholder={t("settings.privacy.deleteConfirmPlaceholder")}
                onChange={(event) => setConfirmText(event.target.value)}
              />{" "}
              {error && (
                <p className="text-xs text-red-600 dark:text-red-400">
                  {error}
                </p>
              )}{" "}
            </div>
          )}{" "}
          <DialogFooter>
            {" "}
            {deleted ? (
              <Button variant="destructive" onClick={() => void signOut()}>
                {" "}
                {t("settings.privacy.signOut")}</Button>
            ) : (
              <Button
                variant="destructive"
                onClick={confirmDelete}
                disabled={deleting || confirmText !== CONFIRM_WORD}
              >
                {" "}
                {deleting
                  ? t("settings.privacy.deleting")
                  : t("settings.privacy.deleteConfirmAction")}</Button>
            )}{" "}
          </DialogFooter>{" "}
        </DialogContent>{" "}
      </Dialog>{" "}
    </Card>
  );
}
