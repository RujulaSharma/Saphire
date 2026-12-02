"use client";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Upload } from "lucide-react";
import { post } from "@/lib/api";
import { useUI } from "@/lib/store";
export function CsvImport() {
  const [busy, setBusy] = useState(false);
  const client = useQueryClient();
  const { notify } = useUI();
  return (
    <label className="admin-button secondary">
      <Upload size={14} />
      {busy ? "Importing…" : "Import CSV"}
      <input
        hidden
        type="file"
        accept=".csv,text/csv"
        disabled={busy}
        onChange={async (e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          setBusy(true);
          try {
            if (file.size > 500000)
              throw new Error("CSV must be smaller than 500 KB.");
            const result = await post("/admin/products/import", {
              csv: await file.text(),
            });
            await client.invalidateQueries({ queryKey: ["admin", "products"] });
            notify(result.message);
          } catch (error) {
            notify((error as Error).message);
          } finally {
            setBusy(false);
            e.target.value = "";
          }
        }}
      />
    </label>
  );
}
