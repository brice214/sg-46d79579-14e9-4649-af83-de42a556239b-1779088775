import type { NextApiRequest, NextApiResponse } from "next";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    console.log("🔔 eBilling Callback Promotion reçu:", JSON.stringify(req.body, null, 2));

    const { reference, amount, transactionid, paymentsystem, state } = req.body;

    if (!reference) {
      return res.status(400).json({ error: "Référence manquante" });
    }

    const { data: transactions, error: findError } = await supabase
      .from("ebilling_transactions")
      .select("*")
      .eq("reference", reference);

    if (findError || !transactions || transactions.length === 0) {
      console.error("❌ Transaction promotion non trouvée:", reference);
      return res.status(404).json({ error: "Transaction introuvable" });
    }

    const transaction = transactions[0];

    if (transaction.status === "paid" || transaction.status === "processed") {
      return res.status(200).json({ success: true, message: "Already processed" });
    }

    let paidAmount: number;
    if (Array.isArray(amount)) {
      paidAmount = parseFloat(amount[0]);
    } else {
      paidAmount = parseFloat(amount);
    }

    if (Math.abs(paidAmount - transaction.amount) > 1) {
      console.error("❌ Montant incorrect:", paidAmount, "vs", transaction.amount);
      return res.status(400).json({ error: "Montant incorrect" });
    }

    const isPaid = state === "paid" ||
                   state === "success" ||
                   state === "completed" ||
                   state === "processed" ||
                   !state;

    const newStatus = isPaid ? "processed" : "failed";

    await supabase
      .from("ebilling_transactions")
      .update({
        status: newStatus,
        transaction_id: transactionid || null,
        operator: paymentsystem || null,
        paid_at: new Date().toISOString()
      })
      .eq("id", transaction.id);

    if (newStatus === "processed") {
      const durationDays = Number((transaction.metadata as any)?.duration_days) || 7;
      const expiresAt = new Date(Date.now() + durationDays * 24 * 60 * 60 * 1000).toISOString();

      const { error: promotionUpdateError } = await supabase
        .from("document_promotions")
        .update({
          status: "active",
          started_at: new Date().toISOString(),
          expires_at: expiresAt,
          updated_at: new Date().toISOString()
        })
        .eq("ebilling_transaction_id", transaction.id);

      if (promotionUpdateError) {
        console.error("❌ Erreur activation document_promotions:", promotionUpdateError);
      }

      const { error: docUpdateError } = await supabase
        .from("documents")
        .update({
          is_promoted: true,
          promoted_until: expiresAt
        })
        .eq("id", transaction.document_id);

      if (docUpdateError) {
        console.error("❌ Erreur activation promotion document:", docUpdateError);
      } else {
        console.log("✅ Document promu jusqu'au:", expiresAt);
      }
    } else {
      await supabase
        .from("document_promotions")
        .update({ status: "cancelled", updated_at: new Date().toISOString() })
        .eq("ebilling_transaction_id", transaction.id);
    }

    return res.status(200).json({
      success: true,
      message: "Callback promotion traité",
      status: newStatus
    });

  } catch (error: any) {
    console.error("❌ Exception callback promotion:", error);
    return res.status(200).json({ success: false, message: "Erreur traitée" });
  }
}