/**
 * Modul: Sanitasi HTML surel untuk Kotak Masuk.
 * Tanggung jawab: Membersihkan HTML dari pengirim (DOMPurify) dan membungkusnya menjadi
 *   dokumen iframe sandbox dengan CSP ketat. Gambar dari luar disembunyikan sampai
 *   pegawai memilih menampilkannya, agar pengirim tidak bisa melacak kapan surel dibuka.
 */

import DOMPurify from "dompurify";

export interface MailDocument {
  /** Dokumen lengkap untuk atribut `srcDoc` iframe. */
  srcDoc: string;
  /** Jumlah gambar dari luar (http/https) yang ditemukan. */
  remoteImages: number;
}

const FORBID_TAGS = ["form", "input", "button", "textarea", "select", "option", "iframe", "frame", "object", "embed", "audio", "video", "base", "meta", "link"];
const REMOTE = /^\s*(https?:)?\/\//i;

function contentSecurityPolicy(allowRemoteImages: boolean): string {
  const images = allowRemoteImages ? "data: https: http:" : "data:";
  return `default-src 'none'; img-src ${images}; style-src 'unsafe-inline'; font-src data:`;
}

/**
 * Membersihkan HTML surel; mengembalikan dokumen iframe dan jumlah gambar luar.
 * `null` bila DOMPurify tidak didukung peramban: pemanggil menampilkan teks polos.
 */
export function buildMailDocument(rawHtml: string, options: { allowRemoteImages: boolean }): MailDocument | null {
  const purify = DOMPurify(window);
  // DOMPurify mengembalikan input apa adanya di peramban yang tidak didukung; jangan pakai HTML-nya.
  if (!purify.isSupported) return null;
  let remoteImages = 0;
  purify.addHook("afterSanitizeAttributes", (node) => {
    const element = node as Element;
    if (element.tagName === "A") {
      element.setAttribute("target", "_blank");
      element.setAttribute("rel", "noopener noreferrer");
    }
    if (element.tagName === "IMG") {
      element.removeAttribute("srcset");
      const src = element.getAttribute("src") ?? "";
      if (REMOTE.test(src)) {
        remoteImages += 1;
        if (!options.allowRemoteImages) {
          element.removeAttribute("src");
          element.setAttribute("alt", element.getAttribute("alt") || "[gambar disembunyikan]");
        }
      }
    }
  });
  const clean = purify.sanitize(rawHtml, {
    FORBID_TAGS,
    FORBID_ATTR: ["srcset", "action", "formaction", "ping"],
    ALLOW_DATA_ATTR: false,
  });
  purify.removeAllHooks();

  const srcDoc = [
    "<!doctype html><html><head><meta charset=\"utf-8\">",
    `<meta http-equiv="Content-Security-Policy" content="${contentSecurityPolicy(options.allowRemoteImages)}">`,
    "<meta name=\"referrer\" content=\"no-referrer\">",
    "<style>body{margin:16px;font-family:'IBM Plex Sans',system-ui,sans-serif;font-size:14px;line-height:1.5;color:#0f172a;overflow-wrap:anywhere}img{max-width:100%;height:auto}table{max-width:100%}a{color:#1e3a5f}</style>",
    "</head><body>",
    clean,
    "</body></html>",
  ].join("");
  return { srcDoc, remoteImages };
}
