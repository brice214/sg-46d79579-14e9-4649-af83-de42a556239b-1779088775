import { useState } from "react";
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
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { initiateDocumentCheckout } from "@/services/ebillingService";
import { cn } from "@/lib/utils";
import { Smartphone, CreditCard, ShieldCheck, Loader2 } from "lucide-react";

interface PurchaseDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  documentId: string;
  documentSlug: string;
  documentTitle: string;
  price: number;
  promoPrice?: number | null;
  currency: string;
  currentUser: any;
}

type PaymentMethod = "mobile_money" | "stripe";

export function PurchaseDialog({
  open,
  onOpenChange,
  documentId,
  documentSlug,
  documentTitle,
  price,
  promoPrice,
  currency,
  currentUser
}: PurchaseDialogProps) {
  const { toast } = useToast();
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("mobile_money");
  const [phone, setPhone] = useState(currentUser?.user_metadata?.phone || "");
  const [loading, setLoading] = useState(false);

  const amount = promoPrice || price;
  const hasPromo = !!promoPrice && promoPrice < price;

  const handleProceed = async () => {
    if (!currentUser) {
      window.location.href = "/auth/connexion";
      return;
    }

    if (paymentMethod === "stripe") {
      toast({
        title: "Bientôt disponible",
        description: "Le paiement par carte bancaire (Stripe) sera disponible prochainement. Merci de choisir Mobile Money."
      });
      return;
    }

    const phoneRegex = /^0[67]\d{7}$/;
    if (!phoneRegex.test(phone)) {
      toast({
        title: "Numéro invalide",
        description: "Le numéro doit commencer par 06 ou 07 et contenir 9 chiffres.",
        variant: "destructive"
      });
      return;
    }

    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user) {
      toast({
        title: "Session expirée",
        description: "Veuillez vous reconnecter avant d'effectuer un achat.",
        variant: "destructive"
      });
      return;
    }

    setLoading(true);

    try {
      const response = await initiateDocumentCheckout({
        document_id: documentId,
        amount,
        short_description: `Achat: ${documentTitle}`,
        client_name: currentUser.user_metadata?.full_name || currentUser.email,
        client_email: currentUser.email,
        client_phone: phone,
        client_address: "Libreville, Gabon",
        document_slug: documentSlug,
        document_title: documentTitle
      });

      const form = window.document.createElement("form");
      form.method = "POST";
      form.action = response.redirectUrl;

      const invoiceField = window.document.createElement("input");
      invoiceField.type = "hidden";
      invoiceField.name = "invoice_number";
      invoiceField.value = response.billId;
      form.appendChild(invoiceField);

      const redirectField = window.document.createElement("input");
      redirectField.type = "hidden";
      redirectField.name = "merchant_redirect_url";
      redirectField.value = response.successUrl;
      form.appendChild(redirectField);

      window.document.body.appendChild(form);
      form.submit();
    } catch (error: any) {
      toast({
        title: "Erreur de paiement",
        description: error.message || "Impossible d'initialiser le paiement. Veuillez réessayer.",
        variant: "destructive"
      });
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg bg-gradient-to-br from-amber-50 to-orange-50 border-or/20">
        <DialogHeader>
          <DialogTitle className="text-2xl text-noir">Confirmer votre achat</DialogTitle>
          <DialogDescription className="text-noir/70">
            Vous êtes sur le point d'acheter <strong className="text-noir">{documentTitle}</strong> pour{" "}
            <strong className="text-or">{amount.toLocaleString()} {currency}</strong>
            {hasPromo && (
              <span className="block mt-1 text-green-600 font-semibold">
                Prix promo ! Économisez {(price - (promoPrice as number)).toLocaleString()} {currency}
              </span>
            )}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div>
            <Label className="text-noir font-semibold mb-3 block">Choisissez un moyen de paiement</Label>
            <div className="space-y-3">
              <button
                type="button"
                onClick={() => setPaymentMethod("mobile_money")}
                className={cn(
                  "w-full p-4 rounded-xl border-2 transition-all text-left",
                  paymentMethod === "mobile_money"
                    ? "border-green-500 bg-green-50 shadow-md"
                    : "border-noir/10 bg-white hover:border-green-300"
                )}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className={cn("p-2 rounded-lg", paymentMethod === "mobile_money" ? "bg-green-500" : "bg-noir/5")}>
                      <Smartphone className={cn("h-5 w-5", paymentMethod === "mobile_money" ? "text-white" : "text-noir/60")} />
                    </div>
                    <div>
                      <p className="font-bold text-noir">Mobile Money</p>
                      <p className="text-xs text-noir/60">Airtel Money &amp; Moov Money</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <img src="/airtel-money-logo.png" alt="Airtel Money" className="h-6 w-auto object-contain" />
                    <img src="/moov-money-logo.png" alt="Moov Money" className="h-6 w-auto object-contain" />
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod("stripe")}
                className={cn(
                  "w-full p-4 rounded-xl border-2 transition-all text-left",
                  paymentMethod === "stripe"
                    ? "border-blue-500 bg-blue-50 shadow-md"
                    : "border-noir/10 bg-white hover:border-blue-300"
                )}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className={cn("p-2 rounded-lg", paymentMethod === "stripe" ? "bg-blue-500" : "bg-noir/5")}>
                      <CreditCard className={cn("h-5 w-5", paymentMethod === "stripe" ? "text-white" : "text-noir/60")} />
                    </div>
                    <div>
                      <p className="font-bold text-noir">Carte bancaire (Stripe)</p>
                      <p className="text-xs text-noir/60">Visa, Mastercard</p>
                    </div>
                  </div>
                  <Badge variant="outline" className="border-amber-300 text-amber-700 bg-amber-50">
                    Bientôt disponible
                  </Badge>
                </div>
              </button>
            </div>
          </div>

          {paymentMethod === "mobile_money" && (
            <div className="space-y-2">
              <Label htmlFor="purchase-phone" className="text-noir">Numéro Mobile Money *</Label>
              <Input
                id="purchase-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="074123456 ou 066123456"
              />
              <p className="text-xs text-noir/50">Numéro Airtel Money ou Moov Money (06 ou 07)</p>
            </div>
          )}

          <div className="flex items-center gap-2 text-xs text-noir/60 bg-green-50 p-3 rounded-lg border border-green-200">
            <ShieldCheck className="h-4 w-4 text-green-600 shrink-0" />
            <span>Connecté en tant que <strong>{currentUser?.email}</strong> • Paiement sécurisé</span>
          </div>
        </div>

        <DialogFooter>
          <Button
            onClick={handleProceed}
            disabled={loading}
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