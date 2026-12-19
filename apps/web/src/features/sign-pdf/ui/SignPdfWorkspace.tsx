"use client";

import { signPdfTool } from "@easytools/tool-manifest";
import { useEffect, useRef, useState } from "react";

import { openPdfPreview, type PdfPreview, type PdfPreviewPage } from "../infrastructure/pdf-preview";
import { inspectSignPdfInWorker, signPdfInWorker } from "../infrastructure/WorkerPdfSignEngine";
import { SignatureEditor, type SignatureImage } from "./SignatureEditor";
import { clamp, pdfPlacement, signatureBox } from "./signature-position";

const defaultAnchor = { x: .8, y: .86 };

interface DocumentView {
  readonly file: File;
  readonly count: number;
  readonly preview: PdfPreview;
}

export function SignPdfWorkspace() {
  const [documentView, setDocumentView] = useState<DocumentView | null>(null);
  const [page, setPage] = useState(1);
  const [view, setView] = useState<PdfPreviewPage | null>(null);
  const [signature, setSignature] = useState<(SignatureImage & { url: string }) | null>(null);
  const [anchor, setAnchor] = useState(defaultAnchor);
  const [size, setSize] = useState(30);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [previewError, setPreviewError] = useState("");
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const workspace = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const active = useRef<AbortController | null>(null);
  const selectedFile = useRef<File | null>(null);
  const box = view && signature ? signatureBox(view, signature, size, anchor) : null;

  useEffect(() => {
    workspace.current?.setAttribute("data-ready", "true");
    return () => {
      selectedFile.current = null;
      active.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (signature) return () => URL.revokeObjectURL(signature.url);
  }, [signature]);

  useEffect(() => {
    if (downloadUrl) return () => URL.revokeObjectURL(downloadUrl);
  }, [downloadUrl]);

  useEffect(() => {
    const preview = documentView?.preview;
    if (preview) return () => preview.close();
  }, [documentView]);

  useEffect(() => {
    if (!documentView || !canvas.current) return;
    const controller = new AbortController();
    void documentView.preview.render(page, canvas.current, controller.signal).then((rendered) => {
      if (!controller.signal.aborted) setView(rendered);
    }).catch(() => {
      if (!controller.signal.aborted) setPreviewError("Impossible d’afficher cette page. Essayez une autre page.");
    });
    return () => controller.abort();
  }, [documentView, page]);

  async function run(message: string, operation: (signal: AbortSignal) => Promise<void>): Promise<void> {
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    setError("");
    setStatus(message);
    setDownloadUrl(null);
    try {
      await operation(controller.signal);
    } catch (reason) {
      setStatus(controller.signal.aborted ? "Opération annulée." : "");
      if (!controller.signal.aborted) {
        setError(reason instanceof Error ? reason.message : "Le traitement du PDF a échoué.");
      }
    } finally {
      active.current = null;
      setBusy(false);
    }
  }

  function chooseFile(files: FileList | null): void {
    if (active.current || !files?.length) return;
    if (files.length > signPdfTool.limits.maxFiles) {
      setError("Choisissez un seul PDF à la fois.");
      return;
    }
    const file = files[0];
    selectedFile.current = file;
    setDocumentView(null);
    setView(null);
    setSignature(null);
    setAnchor(defaultAnchor);
    setSize(30);
    setPage(1);
    setPreviewError("");
    void run("Lecture du PDF…", async (signal) => {
      const count = await inspectSignPdfInWorker(file, signal);
      const preview = await openPdfPreview(file, signal);
      if (signal.aborted) {
        preview.close();
        signal.throwIfAborted();
      }
      setDocumentView({ file, count, preview });
      setStatus("");
    });
  }

  function invalidate(): void {
    setDownloadUrl(null);
    setError("");
    setStatus("");
  }

  function preparePdf(): void {
    if (!documentView || !signature || !view || !box) return;
    void run("Ajout de la signature…", async (signal) => {
      const result = await signPdfInWorker(documentView.file, await signature.blob.arrayBuffer(),
        pdfPlacement(page, view, box), signal);
      signal.throwIfAborted();
      setDownloadUrl(URL.createObjectURL(new Blob([result], { type: "application/pdf" })));
      setStatus("PDF prêt à télécharger.");
    });
  }

  return (
    <section className="workspace sign-workspace" aria-labelledby="sign-workspace-title" ref={workspace} data-ready="false">
      <div className="workspace-card">
        <h2 id="sign-workspace-title">Choisissez votre PDF</h2>
        <p className="workspace-intro">{signPdfTool.limits.maxPages} pages et 25 Mo maximum.</p>
        <div className={documentView ? "reorder-file" : "drop-zone"}
          onDragOver={(event) => event.preventDefault()} onDrop={(event) => {
            event.preventDefault();
            chooseFile(event.dataTransfer.files);
          }}>
          {documentView
            ? <p className="loaded-document">{documentView.file.name}</p>
            : <p>Déposez un fichier ici</p>}
          <label className="file-button">
            {documentView ? "Changer de PDF" : "Choisir un fichier PDF"}
            <input className="sr-only" type="file" accept="application/pdf,.pdf" disabled={busy}
              onChange={(event) => {
                chooseFile(event.currentTarget.files);
                event.currentTarget.value = "";
              }} />
          </label>
        </div>
        {documentView && (
          <div className="sign-layout">
            <SignatureEditor disabled={busy} onApply={(image) => {
              if (selectedFile.current !== documentView.file) return;
              setSignature({ ...image, url: URL.createObjectURL(image.blob) });
              invalidate();
              setStatus("Signature prête. Choisissez son emplacement sur la page.");
            }} />
            <section className="sign-placement" aria-labelledby="sign-placement-title">
              <h3 id="sign-placement-title">Placement sur le PDF</h3>
              <label className="sign-page">
                Page à signer
                <select value={page} disabled={busy} onChange={(event) => {
                  setPage(Number(event.currentTarget.value));
                  setView(null);
                  setPreviewError("");
                  invalidate();
                }}>
                  {Array.from({ length: documentView.count }, (_, index) => (
                    <option key={index + 1} value={index + 1}>Page {index + 1} sur {documentView.count}</option>
                  ))}
                </select>
              </label>
              <p className="muted sign-help" id="sign-placement-help">
                Cliquez ou touchez la page pour placer la signature. Les curseurs permettent d’ajuster sa position et sa taille.
              </p>
              {!view && !previewError && <p className="muted">Chargement de l’aperçu…</p>}
              {previewError && <p className="error-panel" role="alert">{previewError}</p>}
              <div className="sign-paper" data-preview-ready={Boolean(view)} hidden={!view}
                onPointerDown={(event) => {
                  if (busy || !box || event.button !== 0) return;
                  const rect = event.currentTarget.getBoundingClientRect();
                  setAnchor({
                    x: clamp(((event.clientX - rect.left) / rect.width - box.width / 2) / (1 - box.width)),
                    y: clamp(((event.clientY - rect.top) / rect.height - box.height / 2) / (1 - box.height)),
                  });
                  invalidate();
                }}>
                <canvas ref={canvas} aria-label={`Aperçu de la page ${page}`} role="img" />
                {box && signature && (
                  <span className="sign-overlay" data-signature-overlay aria-hidden="true" style={{
                    left: `${box.x * 100}%`,
                    top: `${box.y * 100}%`,
                    width: `${box.width * 100}%`,
                    height: `${box.height * 100}%`,
                    backgroundImage: `url("${signature.url}")`,
                  }} />
                )}
              </div>
              {view && signature && (
                <fieldset className="sign-sliders" disabled={busy} aria-describedby="sign-placement-help">
                  <legend>Ajuster la signature</legend>
                  <label>Taille
                    <input type="range" min={10} max={60} value={size} onChange={(event) => {
                      setSize(event.currentTarget.valueAsNumber);
                      invalidate();
                    }} />
                  </label>
                  <label>Position horizontale
                    <input type="range" min={0} max={100} value={Math.round(anchor.x * 100)} onChange={(event) => {
                      setAnchor({ ...anchor, x: event.currentTarget.valueAsNumber / 100 });
                      invalidate();
                    }} />
                  </label>
                  <label>Position verticale
                    <input type="range" min={0} max={100} value={Math.round(anchor.y * 100)} onChange={(event) => {
                      setAnchor({ ...anchor, y: event.currentTarget.valueAsNumber / 100 });
                      invalidate();
                    }} />
                  </label>
                </fieldset>
              )}
            </section>
          </div>
        )}
        {error && <p className="error-panel" role="alert">{error}</p>}
        <p className="status" role="status">{status}</p>
        <div className="primary-actions">
          <button type="button" className="merge-button" disabled={!box || busy}
            onClick={preparePdf}>Préparer le PDF</button>
          {busy && <button type="button" className="cancel-button" onClick={() => active.current?.abort()}>Annuler</button>}
        </div>
        {downloadUrl && documentView && (
          <div className="split-results">
            <a className="download-button pdf-download-link" href={downloadUrl}
              download={`${documentView.file.name.replace(/\.pdf$/i, "").slice(0, 170) || "document"}-signe.pdf`}>
              Télécharger le PDF signé
            </a>
          </div>
        )}
      </div>
    </section>
  );
}
