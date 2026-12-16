/** Draws the day's slip as a picture, matching the printed bill. */
import {
  CASH_FIELDS,
  NOTES,
  money,
  showDate,
  resultLine,
  summarize,
  type Values,
} from "./report";

const WIDTH = 540;
const PAD = 36;
const ROW = 38;

export function drawBill(date: string, values: Values, font: string) {
  const { num, noteTotal, noteCount, expected, difference } = summarize(values);
  const counted = NOTES.filter((n) => num(`note${n}`) > 0);

  // title + cash rows + (note header, notes, total) + result box
  const height =
    140 +
    (CASH_FIELDS.length + 1) * ROW +
    (noteCount > 0 ? (counted.length + 2) * ROW + 30 : 0) +
    140;

  const scale = 2;
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(scale, scale);
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, WIDTH, height);
  ctx.fillStyle = ctx.strokeStyle = "#000";
  ctx.textBaseline = "middle";

  let y = 0;
  const text = (
    value: string,
    x: number,
    align: CanvasTextAlign = "left",
    size = 22,
    weight = 400
  ) => {
    ctx.font = `${weight} ${size}px ${font}`;
    ctx.textAlign = align;
    ctx.fillText(value, x, y);
  };
  const line = (dashed = true) => {
    ctx.setLineDash(dashed ? [6, 5] : []);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(PAD, y);
    ctx.lineTo(WIDTH - PAD, y);
    ctx.stroke();
  };
  const pair = (label: string, value: string, weight = 400) => {
    y += ROW;
    text(label, PAD, "left", 22, weight);
    text(value, WIDTH - PAD, "right", 22, weight);
  };

  y = 48;
  text("DR Cafe", WIDTH / 2, "center", 34, 700);
  y = 88;
  text(`Daily cash report: ${showDate(date)}`, WIDTH / 2, "center");
  y = 116;
  line();

  for (const { key, label } of CASH_FIELDS) pair(label, money.format(num(key)));
  pair("Expected cash", money.format(expected), 700);

  if (noteCount > 0) {
    y += 30;
    line();
    const countX = WIDTH * 0.58;
    y += ROW;
    text("Note", PAD, "left", 22, 700);
    text("Count", countX, "right", 22, 700);
    text("Amount", WIDTH - PAD, "right", 22, 700);
    for (const n of counted) {
      pair(`₹${n}`, money.format(n * num(`note${n}`)));
      text(String(num(`note${n}`)), countX, "right");
    }
    y += 24;
    line(false);
    y -= 10;
    pair("Total", money.format(noteTotal), 700);
  }

  const top = y + 40;
  ctx.setLineDash([]);
  ctx.lineWidth = 3;
  ctx.strokeRect(PAD, top, WIDTH - PAD * 2, 70);
  y = top + 36;
  text(resultLine(difference), WIDTH / 2, "center", 30, 700);

  return canvas;
}

/**
 * Opens the device's share sheet with the bill attached. Where the browser
 * can't share files, saves the picture so it can be attached by hand.
 */
export async function shareBill(date: string, values: Values) {
  await document.fonts.ready;
  const canvas = drawBill(
    date,
    values,
    getComputedStyle(document.body).fontFamily
  );
  const blob = await new Promise<Blob | null>((done) =>
    canvas.toBlob(done, "image/png")
  );
  if (!blob) return "Could not create the bill image.";

  const name = `dr-cafe-bill-${date}.png`;
  const file = new File([blob], name, { type: "image/png" });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return "Bill shared.";
    } catch (error) {
      // Closing the share sheet is a choice, not a failure.
      if ((error as Error).name === "AbortError") return "";
    }
  }

  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  return "Bill image downloaded. Attach it in WhatsApp.";
}
