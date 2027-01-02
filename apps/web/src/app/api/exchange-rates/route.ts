import { parseRates } from "../../../features/currency/rates";

export async function GET() {
  try {
    const response = await fetch("https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml", {
      signal: AbortSignal.timeout(8000), cache: "no-store",
    });
    if (response.ok) {
      const data = parseRates(await response.text());
      if (data) return Response.json(data, { headers: { "Cache-Control": "public, max-age=900, s-maxage=900" } });
    }
  } catch {
    // Network failures and timeouts use the same retryable response as invalid feeds.
  }
  return Response.json({ error: "Taux indisponibles" }, { status: 503 });
}
