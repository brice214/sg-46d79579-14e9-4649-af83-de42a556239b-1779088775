import type { NextApiRequest, NextApiResponse } from "next";
import { createClient } from "@supabase/supabase-js";
import { getEbillingEnvironmentUrls } from "@/lib/ebillingConfig";
import { getEbillingAccessToken } from "@/lib/ebillingCognito";

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !supabaseServiceKey) {
      return res.status(500).json({ error: "Configuration Supabase manquante" });
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ error: "Authentification requise" });
    }

    const token = authHeader.substring(7);
    const { data: { user }, error: userError } = await supabase.auth.getUser(token);

    if (!user || userError) {
      return res.status(401).json({ error: "Session invalide" });
    }

    const { document_id, client_name, client_email, client_phone, document_title } = req.body;

    if (!document_id || !client_name || !client_email || !client_phone) {
      return res.status(400).json({
        error: "Données manquantes",
        required: ["document_id", "client_name", "client_email", "client_phone"]
      });
    }

    const { data: documentRow, error: docError } = await supabase
      .from("documents")
      .select("id, title, author_id")
      .eq("id", document_id)
      .single();

    if (docError || !documentRow) {
      return res.status(404).json({ error: "Document introuvable" });
    }

    if (documentRow.author_id !== user.id) {
      return res.status(403).json({ error: "Vous ne pouvez promouvoir que vos propres documents" });
    }

    const { data: priceData } = await supabase
      .from("platform_settings")
      .select("value")
      .eq("key", "promotion_price")
      .single();

    const { data: durationData } = await supabase
      .from("platform_settings")
      .select("value")
      .eq("key", "promotion_duration_days")
      .single();

    const { data: modeData } = await supabase
      .from("platform_settings")
      .select("value")
      .eq("key", "ebilling_mode")
      .single();

    const { data: clientIdData } = await supabase
      .from("platform_settings")
      .select("value")
      .eq("key", "ebilling_client_id")
      .single();

    const { data: clientSecretData } = await supabase
      .from("platform_settings")
      .select("value")
      .eq("key", "ebilling_client_secret")
      .single();

    const promotionPrice = Number(priceData?.value) || 2000;
    const durationDays = Number(durationData?.value) || 7;
    const environment: "LAB" | "PROD" = modeData?.value === "PROD" ? "PROD" : "LAB";
    const clientId = clientIdData?.value;
    const clientSecret = clientSecretData?.value;

    if (!clientId || !clientSecret) {
      return res.status(500).json({ error: "Configuration eBilling manquante" });
    }

    const { apiMerchantUrl, portalUrl } = getEbillingEnvironmentUrls(environment);
    const apiUrl = `${apiMerchantUrl}/e_bills`;

    let accessToken: string;
    try {
      accessToken = await getEbillingAccessToken(clientId, clientSecret, environment);
    } catch (authError: any) {
      return res.status(500).json({
        error: "Échec de l'authentification eBilling",
        details: authError.message
      });
    }

    const origin = req.headers.origin || `https://${req.headers.host}`;
    const productionOrigin = origin.includes("afrilitt.com") && !origin.includes("www.")
      ? origin.replace("afrilitt.com", "www.afrilitt.com")
      : origin;

    const successUrl = `${productionOrigin}/paiement/success`;

    const timestamp = Date.now();
    const random = Math.floor(Math.random() * 1000);
    const reference = `PROMO-${timestamp}-${random}`;

    const { data: transaction, error: createError } = await supabase
      .from("ebilling_transactions")
      .insert({
        document_id,
        user_id: user.id,
        amount: promotionPrice,
        status: "created",
        reference,
        client_name,
        client_email,
        client_phone,
        client_address: "Libreville, Gabon",
        short_description: `Promotion: ${document_title || documentRow.title}`,
        metadata: {
          type: "promotion",
          duration_days: durationDays,
          document_title: document_title || documentRow.title
        }
      })
      .select()
      .single();

    if (createError || !transaction) {
      return res.status(500).json({
        error: "Erreur création transaction",
        details: createError?.message
      });
    }

    const { error: promotionError } = await supabase
      .from("document_promotions")
      .insert({
        document_id,
        author_id: user.id,
        amount: promotionPrice,
        status: "pending",
        ebilling_transaction_id: transaction.id
      });

    if (promotionError) {
      await supabase.from("ebilling_transactions").delete().eq("id", transaction.id);
      return res.status(500).json({
        error: "Erreur création de la promotion",
        details: promotionError.message
      });
    }

    const ebillingPayload = {
      amount: promotionPrice,
      short_description: `Promotion: ${document_title || documentRow.title}`,
      payer_email: client_email,
      payer_msisdn: client_phone,
      payer_name: client_name,
      external_reference: reference,
      expiry_period: 30
    };

    const ebillingResponse = await fetch(apiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${accessToken}`
      },
      body: JSON.stringify(ebillingPayload)
    });

    const responseText = await ebillingResponse.text();

    if (!ebillingResponse.ok) {
      await supabase.from("document_promotions").delete().eq("ebilling_transaction_id", transaction.id);
      await supabase.from("ebilling_transactions").delete().eq("id", transaction.id);
      return res.status(500).json({
        error: "Erreur API eBilling",
        details: responseText,
        status: ebillingResponse.status
      });
    }

    let ebillingData;
    try {
      ebillingData = JSON.parse(responseText);
    } catch {
      return res.status(500).json({ error: "Réponse eBilling invalide", details: responseText });
    }

    const billId = ebillingData?.e_bill?.bill_id ||
                   ebillingData?.bill_id ||
                   ebillingData?.data?.bill_id ||
                   ebillingData?.id;

    if (!billId) {
      return res.status(500).json({ error: "Bill ID non reçu", response: ebillingData });
    }
    
    const apiProvidedUrl = ebillingData?.e_bill?.payment_url || 
                           ebillingData?.payment_url || 
                           ebillingData?.data?.payment_url;
                           
    const finalPortalUrl = apiProvidedUrl || portalUrl;

    await supabase
      .from("ebilling_transactions")
      .update({
        status: "pending",
        ebilling_id: billId,
        updated_at: new Date().toISOString()
      })
      .eq("id", transaction.id);

    return res.status(200).json({
      success: true,
      billId,
      redirectUrl: finalPortalUrl,
      successUrl,
      reference
    });

  } catch (error: any) {
    console.error("Erreur checkout promotion:", error);
    return res.status(500).json({ error: "Erreur serveur", message: error.message });
  }
}