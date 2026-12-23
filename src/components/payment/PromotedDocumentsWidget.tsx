import { useState, useEffect } from "react";
import Link from "next/link";
import { Megaphone, FileText } from "lucide-react";
import { promotionService } from "@/services/promotionService";

interface PromotedDocument {
  id: string;
  title: string;
  slug: string;
  price: number;
  promo_price: number | null;
  currency: string;
  cover_image_url: string | null;
  profiles?: { full_name: string | null } | null;
}

interface PromotedDocumentsWidgetProps {
  excludeDocumentId?: string;
}

export function PromotedDocumentsWidget({ excludeDocumentId }: PromotedDocumentsWidgetProps) {
  const [documents, setDocuments] = useState<PromotedDocument[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    promotionService.getPromotedDocuments(excludeDocumentId || null, 3).then((docs) => {
      if (mounted) {
        setDocuments(docs as PromotedDocument[]);
        setLoading(false);
      }
    });
    return () => {
      mounted = false;
    };
  }, [excludeDocumentId]);

  if (loading || documents.length === 0) {
    return null;
  }

  return (
    <div className="bg-card rounded-xl border border-or/20 p-5 space-y-4">
      <div className="flex items-center gap-2 text-noir/70">
        <Megaphone className="h-4 w-4 text-or" />
        <h3 className="text-sm font-semibold uppercase tracking-wide">Documents sponsorisés</h3>
      </div>
      <div className="space-y-3">
        {documents.map((doc) => (
          <Link
            key={doc.id}
            href={`/documents/${doc.slug}`}
            className="flex gap-3 p-3 rounded-lg border border-or/20 bg-background hover:border-or/50 hover:shadow-md transition-all"
          >
            <div className="h-16 w-12 rounded overflow-hidden shrink-0 bg-muted">
              {doc.cover_image_url ? (
                <img src={doc.cover_image_url} alt={doc.title} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-noir/30">
                  <FileText className="h-5 w-5" />
                </div>
              )}
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-sm text-noir line-clamp-2">{doc.title}</p>
              <p className="text-xs text-noir/50 mt-1 truncate">
                {doc.profiles?.full_name || "Auteur AfriLitt"}
              </p>
              <p className="text-xs font-bold text-or mt-1">
                {(doc.promo_price || doc.price).toLocaleString()} {doc.currency}
              </p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}