import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import Link from "next/link";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { CheckCircle2, XCircle, Loader2 } from "lucide-react";

type ConfirmState = "loading" | "success" | "error";

export default function ConfirmEmail() {
  const router = useRouter();
  const [state, setState] = useState<ConfirmState>("loading");
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    let isMounted = true;

    const handleConfirmation = async () => {
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();

      if (sessionError || !session?.user) {
        if (isMounted) {
          setState("error");
          setErrorMessage("Le lien de confirmation est invalide ou a expiré. Veuillez réessayer de vous connecter.");
        }
        return;
      }

      const { data: profile } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", session.user.id)
        .single();

      if (!isMounted) return;

      setState("success");

      const destination = profile?.role === "admin" ? "/admin" : "/dashboard";

      setTimeout(() => {
        if (isMounted) {
          router.push(destination);
        }
      }, 1800);
    };

    handleConfirmation();

    return () => {
      isMounted = false;
    };
  }, [router]);

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header />
      <main className="flex-1 flex items-center justify-center p-4 py-12 relative overflow-hidden">
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: "url('/afrilitt-background.jpg')" }}
        >
          <div className="absolute inset-0 bg-gradient-to-br from-black/80 via-earth/60 to-black/80 backdrop-blur-sm"></div>
        </div>

        <div className="absolute inset-0 bg-adinkra opacity-10"></div>

        <Card className="w-full max-w-md relative z-10 border-gold/30 shadow-2xl backdrop-blur-md bg-card/95">
          <CardHeader className="space-y-2 text-center border-b border-gold/20 pb-6">
            <CardTitle className="font-serif text-2xl text-transparent bg-clip-text bg-gradient-to-r from-earth via-gold to-forest">
              Confirmation du compte
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-8 pb-8 flex flex-col items-center text-center gap-4">
            {state === "loading" && (
              <>
                <Loader2 className="h-12 w-12 text-gold animate-spin" />
                <CardDescription className="text-base">
                  Vérification de votre compte en cours...
                </CardDescription>
              </>
            )}

            {state === "success" && (
              <>
                <CheckCircle2 className="h-14 w-14 text-forest" />
                <div className="space-y-1">
                  <p className="font-serif text-lg font-semibold text-foreground">
                    Compte confirmé avec succès
                  </p>
                  <CardDescription className="text-base">
                    Redirection vers votre tableau de bord...
                  </CardDescription>
                </div>
              </>
            )}

            {state === "error" && (
              <>
                <XCircle className="h-14 w-14 text-destructive" />
                <div className="space-y-3">
                  <p className="font-serif text-lg font-semibold text-foreground">
                    Lien invalide
                  </p>
                  <CardDescription className="text-base">
                    {errorMessage}
                  </CardDescription>
                  <Button asChild className="bg-gradient-to-r from-earth via-gold to-forest text-white hover:opacity-90 mt-2">
                    <Link href="/auth/connexion">Aller à la connexion</Link>
                  </Button>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </main>
      <Footer />
    </div>
  );
}