import Image from "next/image";

const imagePath = "/community/wechat-official-account.jpg";

export function WeChatQr({ locale = "en" }: { locale?: "en" | "zh" }) {
  const title = locale === "zh" ? "微信公众号" : "WeChat Official Account";
  const action = locale === "zh" ? "打开微信公众号二维码原图" : "Open the full-size WeChat QR code";
  return (
    <figure className="inline-flex flex-col items-center gap-2 text-center">
      <a href={imagePath} target="_blank" rel="noopener noreferrer" aria-label={action}
        className="focus-ring block max-w-full bg-white p-2">
        <Image src={imagePath} alt={title} width={144} height={144} className="h-auto max-w-full" />
      </a>
      <figcaption className="text-sm text-white/70">{title}</figcaption>
    </figure>
  );
}
