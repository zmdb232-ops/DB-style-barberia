import { iconImage } from "@/lib/icon-image";

export async function GET(req: Request, { params }: { params: Promise<{ size: string }> }) {
  const { size } = await params;
  const px = size === "192" ? 192 : 512;
  const maskable = new URL(req.url).searchParams.get("maskable") === "1";
  return iconImage(px, maskable);
}
