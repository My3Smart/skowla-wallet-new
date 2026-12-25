import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

async function extractImageText(
  image: File | string | HTMLCanvasElement,
  onProgress?: (progress: number) => void,
): Promise<string> {
  const { createWorker } = await import("tesseract.js");

  const worker = await createWorker(["eng", "msa"], 1, {
    logger: (message) => {
      if (message.status === "recognizing text") {
        onProgress?.(
          Math.round(message.progress * 100)
        );
      }
    },
  });

  try {
    const result = await worker.recognize(image);

    return result.data.text.trim();
  } finally {
    await worker.terminate();
  }
}

// Extract text from PDF
async function extractPdfText(
  file: File,
  onProgress?: (progress: number) => void,
): Promise<string> {
  const pdfjs = await import("pdfjs-dist");

  pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

  const buffer = await file.arrayBuffer();

  const loadingTask = pdfjs.getDocument({
    data: new Uint8Array(buffer),
    isEvalSupported: false,
  });

  try {
    const pdf = await loadingTask.promise;

    // Limit processing to 5 pages.
    if (pdf.numPages > 5) {
      throw new Error(
        "MC PDF must not exceed 5 pages."
      );
    }

    const pages: string[] = [];

    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);

      try {
        const content = await page.getTextContent();

        let text = content.items
          .map((item) => {
            if ("str" in item) {
              return item.str + (
                item.hasEOL ? "\n" : " "
              );
            }

            return "";
          })
          .join("")
          .trim();

        // If the PDF contains little or no embedded text,
        // render the page and scan it using OCR.
        if (text.length < 30) {
          const viewport = page.getViewport({
            scale: 2,
          });

          const canvas = document.createElement("canvas");

          canvas.width = Math.ceil(viewport.width);
          canvas.height = Math.ceil(viewport.height);

          if (canvas.width * canvas.height > 16000000) {
            throw new Error("PDF page is too large.");
          }

          const context = canvas.getContext("2d");

          if (!context) {
            throw new Error(
              "Unable to process PDF page."
            );
          }

          try {
            await page.render({
              canvas,
              canvasContext: context,
              viewport,
            }).promise;

            text = await extractImageText(
              canvas,
              (progress) => {
                onProgress?.(
                  Math.round(
                    ((i - 1 + progress / 100) /
                      pdf.numPages) * 100
                  )
                );
              }
            );
          } finally {
            canvas.width = 0;
            canvas.height = 0;
          }
        }

        pages.push(text);

        onProgress?.(
          Math.round((i / pdf.numPages) * 100)
        );
      } finally {
        page.cleanup();
      }
    }

    return pages.join("\n\n").trim();
  } finally {
    await loadingTask.destroy();
  }
}

// Main MC extraction function
export async function extractMcText(
  file: File | string,
  onProgress?: (progress: number) => void,
): Promise<string> {
  if (typeof window === "undefined") {
    throw new Error(
      "MC scanning must run in the browser."
    );
  }

  if (
    file instanceof File &&
    (
      file.type === "application/pdf" ||
      file.name.toLowerCase().endsWith(".pdf")
    )
  ) {
    return extractPdfText(file, onProgress);
  }

  return extractImageText(file, onProgress);
}

export function extractMcDates(text: string): {
  startDate: string;
  endDate: string;
} | null {
  const months: Record<string, number> = {
    jan: 1, january: 1, januari: 1,
    feb: 2, february: 2, februari: 2,
    mar: 3, march: 3, mac: 3,
    apr: 4, april: 4,
    may: 5, mei: 5,
    jun: 6, june: 6,
    jul: 7, july: 7, julai: 7,
    aug: 8, august: 8, ogos: 8,
    sep: 9, sept: 9, september: 9,
    oct: 10, october: 10, okt: 10, oktober: 10,
    nov: 11, november: 11,
    dec: 12, december: 12, dis: 12, disember: 12,
  };

  function formatDate(
    day: number,
    month: number,
    year: number
  ): string | null {
    const date = new Date(
      Date.UTC(year, month - 1, day)
    );

    if (
      date.getUTCFullYear() !== year ||
      date.getUTCMonth() !== month - 1 ||
      date.getUTCDate() !== day
    ) {
      return null;
    }

    return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  }

  function parseDate(value: string): string | null {
    value = value.trim().toLowerCase();

    // YYYY-MM-DD
    const iso = value.match(
      /^(\d{4})-(\d{1,2})-(\d{1,2})$/
    );

    if (iso) {
      return formatDate(
        Number(iso[3]),
        Number(iso[2]),
        Number(iso[1])
      );
    }

    // DD/MM/YYYY, DD-MM-YYYY, DD.MM.YYYY
    const numeric = value.match(
      /^(\d{1,2})\s*[\/.-]\s*(\d{1,2})\s*[\/.-]\s*(\d{4})$/
    );

    if (numeric) {
      return formatDate(
        Number(numeric[1]),
        Number(numeric[2]),
        Number(numeric[3])
      );
    }

    // DD Month YYYY
    const written = value.match(
      /^(\d{1,2})\s+([a-z]+)\s*,?\s*(\d{4})$/
    );

    if (written) {
      const month = months[written[2]];

      if (month) {
        return formatDate(
          Number(written[1]),
          month,
          Number(written[3])
        );
      }
    }

    return null;
  }

  const normalized = text
    .replace(/\s+/g, " ")
    .trim();

  const datePattern =
    "(\\d{4}-\\d{1,2}-\\d{1,2}" +
    "|\\d{1,2}\\s*[\\/.-]\\s*\\d{1,2}\\s*[\\/.-]\\s*\\d{4}" +
    "|\\d{1,2}\\s+[a-zA-Z]+\\s*,?\\s*\\d{4})";

  // Detect explicitly labelled start date
  const startMatch = normalized.match(
    new RegExp(
      "(?:medical leave start|leave start|start date|tarikh mula|bermula)\\s*:?\\s*" +
        datePattern,
      "i"
    )
  );

  // Detect explicitly labelled end date
  const endMatch = normalized.match(
    new RegExp(
      "(?:medical leave end|leave end|end date|tarikh tamat|tarikh akhir)\\s*:?\\s*" +
        datePattern,
      "i"
    )
  );

  if (startMatch && endMatch) {
    const startDate = parseDate(startMatch[1]);
    const endDate = parseDate(endMatch[1]);

    if (
      startDate &&
      endDate &&
      startDate <= endDate
    ) {
      return { startDate, endDate };
    }
  }

  // Fallback: detect an explicit date range
  // Example: 22/12/2026 to 23/12/2026
  const rangeMatch = normalized.match(
    new RegExp(
      datePattern +
        "\\s*(?:to|until|hingga|sampai|–|—|-)\\s*" +
        datePattern,
      "i"
    )
  );

  if (rangeMatch) {
    const startDate = parseDate(rangeMatch[1]);
    const endDate = parseDate(rangeMatch[2]);

    if (
      startDate &&
      endDate &&
      startDate <= endDate
    ) {
      return { startDate, endDate };
    }
  }

  return null;
}