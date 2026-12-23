import { supabase } from "@/integrations/supabase/client";

export interface PromotionSettings {
  price: number;
  durationDays: number;
}

export interface PromotionCheckoutRequest {
  document_id: string;
  client_name: string;
  client_email: string;
  client_phone: string;
  document_title: string;
}

export interface PromotionCheckoutResponse {
  success: boolean;
  billId: string;
  redirectUrl: string;
  successUrl: string;
  reference: string;
}

export const promotionService = {
  async getPromotionSettings(): Promise<PromotionSettings> {
    const { data: priceData } = await supabase
      .from("platform_settings")
      .select("value")
      .eq("key", "promotion_price")
      .maybeSingle();

    const { data: durationData } = await supabase
      .from("platform_settings")
      .select("value")
      .eq("key", "promotion_duration_days")
      .maybeSingle();

    return {
      price: Number(priceData?.value) || 2000,
      durationDays: Number(durationData?.value) || 7
    };
  },

  async getActivePromotion(documentId: string) {
    const { data, error } = await supabase
      .from("document_promotions")
      .select("*")
      .eq("document_id", documentId)
      .eq("status", "active")
      .order("created_at", { ascending: false })
      .maybeSingle();

    if (error) {
      console.error("Error fetching active promotion:", error);
      return null;
    }

    return data;
  },

  async initiatePromotionCheckout(
    request: PromotionCheckoutRequest
  ): Promise<PromotionCheckoutResponse> {
    const { data: { session } } = await supabase.auth.getSession();

    const response = await fetch("/api/payments/ebilling/checkout-promotion", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {})
      },
      body: JSON.stringify(request)
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Erreur lors de l'initialisation de la promotion");
    }

    return data;
  },

  async getPromotedDocuments(excludeDocumentId: string | null, limit: number = 3) {
    let query = supabase
      .from("documents")
      .select(`
        id, title, slug, price, promo_price, currency, cover_image_url,
        profiles!documents_author_id_fkey(full_name)
      `)
      .eq("is_promoted", true)
      .eq("is_published", true)
      .eq("is_approved", true)
      .gt("promoted_until", new Date().toISOString());

    if (excludeDocumentId) {
      query = query.neq("id", excludeDocumentId);
    }

    const { data, error } = await query;

    if (error) {
      console.error("Error fetching promoted documents:", error);
      return [];
    }

    if (!data || data.length === 0) return [];

    const shuffled = [...data].sort(() => Math.random() - 0.5);
    return shuffled.slice(0, limit);
  }
};