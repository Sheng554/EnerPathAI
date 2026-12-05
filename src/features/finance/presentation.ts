/** Names are presentation labels only; canonical scenario identity is unchanged. */
export function pathwayName(id: string): string {
  const names: Record<string, string> = {
    "P-BASE": "Current operations",
    "B-BASE": "Development baseline",
    "P-LOAN": "Solar ATAP + Loan",
    "P-PPA": "Solar SELCO + PPA",
    "P-GET": "Green electricity procurement",
    "P-CASH": "Solar cash purchase",
    "P-FUTURE": "Future development · solar loan",
    "P-LOAN-CREDIT": "Solar ATAP + Loan · hypothetical credit",
    "P-HYBRID": "Solar + green electricity hybrid",
    "P-SELCO-LOAN": "Solar SELCO + Loan",
    "P-LOAN-WORST": "Solar loan · conservative",
    "P-LOAN-BEST": "Solar loan · optimistic",
    "P-QUOTE-A": "Solar quotation A",
    "P-QUOTE-B": "Solar quotation B",
    "C-ORIGINAL": "Installed system · saved scenario",
  };
  if (names[id]) return names[id];
  const capacity = id.match(/LOAN-(\d+)/);
  if (capacity) return `Solar loan · ${capacity[1]} kWp`;
  return id
    .replace(/^[PB]-/, "")
    .replaceAll("-", " ")
    .toLowerCase()
    .replace(/^./, (c) => c.toUpperCase());
}
