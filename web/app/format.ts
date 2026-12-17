export const SITE = "https://prime-lyart-eta.vercel.app";
export const REPO = "https://github.com/nightraven4545/Prime";
export const src = (path: string) => `${REPO}/blob/HEAD/${path}`;

export const BANKS = { JPM: "JPMorgan Chase", BAC: "Bank of America", C: "Citigroup", WFC: "Wells Fargo", GS: "Goldman Sachs" };
/** Names short enough for chart labels at phone width. */
export const SHORT: Record<string, string> = { JPM: "JPMorgan", BAC: "BofA", C: "Citi", WFC: "Wells Fargo", GS: "Goldman" };

export const crore = (x: number) => {
  const n = Math.round(x); // sign from the rounded value, so -0.4 reads "₹0", not "-₹0"
  return `${n < 0 ? "-" : ""}₹${Math.abs(n).toLocaleString("en-IN")} crore`;
};
export const usdBn = (millions: number) => `$${(millions / 1000).toFixed(1)}bn`;
export const percent = (x: number) => `${Math.round(x * 100)}%`;
