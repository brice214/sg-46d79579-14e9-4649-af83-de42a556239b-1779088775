import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, Megaphone, ShieldCheck } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { promotionService } from "@/services/promotionService";
import type { PromotionSettings } from "@/services/promotionService";

interface PromoteDocumentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  documentId: string;
  documentTitle: string;
  currentUser: any;
  onPromotionStarted?: () => void;
}

export function PromoteDocumentDialog({
  open,
  onOpenChange,
  documentId,
  documentTitle,
  currentUser,
  onPromotionStarted
}: PromoteDocumentDialogProps) {
  const { toast } = useToast();
  const [settings, setSettings] = useState<PromotionSettings>({ price: 2000, durationDays: 7 });
  const [phone, setPhone] = useState(currentUser?.user_metadata?.phone || "");
  const [loading, setLoading] = useState(false);
  const [loadingSettings, setLoadingSettings] = useState(true);

  useEffect(() => {
    if (open) {
      setLoadingSettings(true);
      promotionService.getPromotionSettings()
        .then(setSettings)
        .finally(() => setLoadingSettings(false));
    }
  }, [open]);

  const handleProceed = async () => {
    const phoneRegex = /^0[67]\d{7}$/;
    if (!phoneRegex.test(phone)) {
      toast({
        title: "Numéro invalide",
        description: "Entrez un numéro Mobile Money valide (06 ou 07 suivi de 7 chiffres).",
        variant: "destructive"
      });
      return;
    }

    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user) {
      toast({
        title: "Session expirée",
        description: "Veuillez vous reconnecter pour promouvoir ce document.",
        variant: "destructive"
      });
      return;
    }

    setLoading(true);
    try {
      const response = await promotionService.initiatePromotionCheckout({
        document_id: documentId,
        client_name: currentUser?.user_metadata?.full_name || currentUser?.email || "Auteur AfriLitt",
        client_email: currentUser?.email || "",
        client_phone: phone,
        document_title: documentTitle
      });

      onPromotionStarted?.();

      const form = document.createElement("form");
      form.method = "POST";
      form.action = response.redirectUrl;

      const invoiceField = document.createElement("input");
      invoiceField.type = "hidden";
      invoiceField.name = "invoice_number";
      invoiceField.value = response.billId;
      form.appendChild(invoiceField);

      const redirectField = document.createElement("input");
      redirectField.type = "hidden";
      redirectField.name = "merchant_redirect_url";
      redirectField.value = response.successUrl;
      form.appendChild(redirectField);

      document.body.appendChild(form);
      form.submit();
    } catch (error: any) {
      toast({
        title: "Erreur",
        description: error.message || "Impossible d'initialiser la promotion.",
        variant: "destructive"
      });
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md bg-gradient-to-br from-amber-50 to-orange-50 border-or/20">
        <DialogHeader>
          <DialogTitle className="text-xl text-noir flex items-center gap-2">
            <Megaphone className="h-5 w-5 text-or" />
            Promouvoir ce document
          </DialogTitle>
          <DialogDescription className="text-noir/70">
            <strong className="text-noir">{documentTitle}</strong> sera affiché aléatoirement
            sur les pages produit du site pendant{" "}
            <strong className="text-or">
              {loadingSettings ? "..." : `${settings.durationDays} jour${settings.durationDays > 1 ? "s" : ""}`}
            </strong>
            {" "}pour{" "}
            <strong className="text-or">
              {loadingSettings ? "..." : `${settings.price.toLocaleString()} XAF`}
            </strong>.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <Label htmlFor="promote-phone" className="text-noir">Numéro Mobile Money *</Label>
            <Input
              id="promote-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="074123456 ou 066123456"
            />
          </div>

          <div className="flex items-center gap-2 text-xs text-noir/60 bg-green-50 p-3 rounded-lg border border-green-200">
            <ShieldCheck className="h-4 w-4 text-green-600 shrink-0" />
            <span>Paiement sécurisé via eBilling • Activation automatique après confirmation</span>
          </div>
        </div>

        <DialogFooter>
          <Button
            onClick={handleProceed}
            disabled={loading || loadingSettings}
            className="w-full h-12 text-base bg-or hover:bg-or/90 text-noir font-bold"
          >
            {loading ? (
              <>
                <Loader2 className="h-5 w-5 mr-2 animate-spin" />
                Redirection en cours...
              </>
            ) : (
              "Procéder au paiement"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}