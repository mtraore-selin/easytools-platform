"use client";

import { useState } from "react";
import { decodeJwt } from "./decode-jwt";

export function JwtDecoderWorkspace() {
  const [token, setToken] = useState("");
  const [decoded, setDecoded] = useState<ReturnType<typeof decodeJwt>>();
  const [error, setError] = useState("");

  return (
    <section className="workspace source-workspace" aria-labelledby="jwt-workspace">
      <form className="workspace-card" onSubmit={(event) => {
        event.preventDefault();
        try {
          setDecoded(decodeJwt(token));
          setError("");
        } catch (reason) {
          setDecoded(undefined);
          setError(reason instanceof Error ? reason.message : "Impossible de décoder le jeton.");
        }
      }}>
        <h2 id="jwt-workspace">Inspectez votre jeton</h2>
        <div className="source-editor latex-editor">
          <label htmlFor="jwt-source" className="source-label">Jeton JWT</label>
          <textarea id="jwt-source" rows={5} value={token} autoComplete="off" autoCapitalize="off" spellCheck={false}
            onChange={(event) => {
              setToken(event.target.value);
              setDecoded(undefined);
              setError("");
            }} />
        </div>
        {error && <p className="error-panel" role="alert">{error}</p>}
        <div className="primary-actions merge-actions">
          <button type="submit" className="merge-button" disabled={!token.trim()}>Décoder le jeton</button>
        </div>
        {decoded && (
          <>
            <p className="status" role="status">Jeton décodé · Signature non vérifiée.</p>
            <div className="source-layout">
              <div className="source-editor">
                <label htmlFor="jwt-header" className="source-label">En-tête JSON</label>
                <textarea id="jwt-header" value={decoded.header} readOnly />
              </div>
              <div className="source-editor">
                <label htmlFor="jwt-payload" className="source-label">Contenu JSON</label>
                <textarea id="jwt-payload" value={decoded.payload} readOnly />
              </div>
            </div>
          </>
        )}
      </form>
    </section>
  );
}
