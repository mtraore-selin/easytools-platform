import { strToU8, zipSync } from "fflate";

const chapter = (content: string) => `<html xmlns="http://www.w3.org/1999/xhtml"><body>${content}</body></html>`;

export function sampleEpub({ layout = "", encrypted = false, extraFiles = {} }: {
  layout?: string; encrypted?: boolean; extraFiles?: Record<string, Uint8Array>;
} = {}) {
  return zipSync({
    mimetype: strToU8("application/epub+zip"),
    "META-INF/container.xml": strToU8('<container xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="Livre/contenu.opf"/></rootfiles></container>'),
    "Livre/contenu.opf": strToU8(`<package xmlns="http://www.idpf.org/2007/opf">
      <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
        <dc:title>Une balade à Lyon</dc:title><dc:creator>Camille Martin</dc:creator><dc:language>fr</dc:language>
        ${layout ? `<meta property="rendition:layout">${layout}</meta>` : ""}
      </metadata>
      <manifest>
        <item id="two" href="chapitres/suite.xhtml" media-type="application/xhtml+xml"/>
        <item id="one" href="chapitres/d%C3%A9but.xhtml" media-type="application/xhtml+xml"/>
      </manifest>
      <spine><itemref idref="one"/><itemref idref="two"/></spine>
    </package>`),
    "Livre/chapitres/début.xhtml": strToU8(chapter(`
      <h1>Le départ</h1><p>Nous traversons <em>la Saône</em>.</p>
      <script>Contenu ignoré</script><img src="https://example.invalid/photo.png" alt="Photo distante"/>
      <img src="../illustrations/local.png" alt="Illustration locale"/>`)),
    "Livre/chapitres/suite.xhtml": strToU8(chapter("<h1>Le retour</h1><p>La place est éclairée.</p>")),
    ...(encrypted ? {
      "META-INF/encryption.xml": strToU8('<encryption><CipherReference URI="Livre/chapitres/suite.xhtml"/></encryption>'),
    } : {}),
    ...extraFiles,
  });
}
