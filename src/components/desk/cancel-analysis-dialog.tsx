"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useTrackRecord } from "@/lib/data/store";
import type { Analysis } from "@/lib/types";

/** Annule une analyse en notant pourquoi, ou complète la raison d'une analyse déjà annulée. */
export function CancelAnalysisDialog({ analysis: a, onClose }: { analysis: Analysis; onClose: () => void }) {
  const { cancelAnalysis } = useTrackRecord();
  const [reason, setReason] = useState(a.cancelReason ?? "");
  const already = a.status === "invalidated";

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    cancelAnalysis(a.id, reason);
    onClose();
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <form onSubmit={submit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>{already ? `Pourquoi ${a.pair} a été annulée` : `Annuler l'analyse ${a.pair}`}</DialogTitle>
            {!already && <DialogDescription>Elle reste consultable dans l&apos;onglet « Annulées » du Desk.</DialogDescription>}
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="cancel-reason">Pourquoi ?</Label>
            <Textarea
              id="cancel-reason"
              autoFocus
              rows={4}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Ex : le prix est parti sans moi, news trop proche, structure cassée…"
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={onClose}>
              Retour
            </Button>
            <Button type="submit">{already ? "Enregistrer" : "Annuler l'analyse"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
